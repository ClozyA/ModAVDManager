//go:build windows

package win

import (
	"encoding/json"
	"errors"
	"fmt"
	"net/url"
	"os"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
	"sync"
	"syscall"
	"time"
	"unsafe"
)

// ErrWebView2NotFound reports that no installed Edge WebView2 Runtime DLL was found on this machine.
var ErrWebView2NotFound = errors.New("未找到 Microsoft Edge WebView2 运行时")

// WebView2Options configures a frameless WebView2 host window.
type WebView2Options struct {
	Title          string
	URL            string
	UserDataDir    string
	Width          int
	Height         int
	MinWidth       int
	MinHeight      int
	DevTools       bool
	OnOpenExternal func(rawURL string)
}

// WebView2Window is a frameless native Win32 window hosting Edge WebView2 with zero native titlebar.
// The web page renders its own titlebar and drives drag/resize/minimize/maximize/close via
// window.chrome.webview.postMessage.
type WebView2Window struct {
	opt  WebView2Options
	done chan struct{}

	mu        sync.Mutex
	hwnd      uintptr
	closed    bool
	maximized bool
	ready     chan error
	readyOnce sync.Once

	// COM interfaces and handlers kept alive on the struct for the window's lifetime.
	env             *iCoreWebView2Environment
	controller      *iCoreWebView2Controller
	webview         *iCoreWebView2
	envHandler      comEnvCompletedHandler
	ctrlHandler     comCtrlCompletedHandler
	msgHandler      comWebMsgHandler
	newWinHandler   comNewWinHandler
	navStartHandler comNavStartHandler
}

// Done is closed when the WebView2 window has been destroyed and its message loop has exited.
func (w *WebView2Window) Done() <-chan struct{} { return w.done }

// Visible reports whether the host window is currently visible and alive.
func (w *WebView2Window) Visible() bool {
	w.mu.Lock()
	hwnd, closed := w.hwnd, w.closed
	w.mu.Unlock()
	if closed || hwnd == 0 {
		return false
	}
	r, _, _ := wv2IsWindowVisible.Call(hwnd)
	return r != 0
}

// Show restores and brings the host window to the foreground.
func (w *WebView2Window) Show() bool {
	return w.postApp(wmWV2Show)
}

// Hide hides the host window (leaving the process in the system tray).
func (w *WebView2Window) Hide() bool {
	return w.postApp(wmWV2Hide)
}

// Toggle hides the window when visible, or restores and focuses it when hidden/minimized.
func (w *WebView2Window) Toggle() bool {
	return w.postApp(wmWV2Toggle)
}

// Close asks the host window to close and release WebView2 cleanly.
func (w *WebView2Window) Close() {
	_ = w.postApp(wmWV2Close)
}

func (w *WebView2Window) postApp(msg uintptr) bool {
	w.mu.Lock()
	hwnd, closed := w.hwnd, w.closed
	w.mu.Unlock()
	if closed || hwnd == 0 {
		return false
	}
	r, _, _ := wv2PostMessageW.Call(hwnd, msg, 0, 0)
	return r != 0
}

func (w *WebView2Window) signalReady(err error) {
	w.readyOnce.Do(func() {
		w.ready <- err
	})
}

// OpenWebView2Window opens a frameless native Win32 window hosting Edge WebView2.
// It waits until the host window and WebView2 controller have initialized (or returns an error so the caller can
// fall back to Edge --app).
func OpenWebView2Window(opt WebView2Options) (*WebView2Window, error) {
	dllPath, err := FindWebView2DLL()
	if err != nil {
		return nil, err
	}
	if opt.Title == "" {
		opt.Title = "ModAVD"
	}
	if opt.Width <= 0 {
		opt.Width = 1220
	}
	if opt.Height <= 0 {
		opt.Height = 800
	}
	if opt.MinWidth <= 0 {
		opt.MinWidth = 860
	}
	if opt.MinHeight <= 0 {
		opt.MinHeight = 580
	}
	if opt.UserDataDir != "" {
		if err := os.MkdirAll(opt.UserDataDir, 0o755); err != nil {
			return nil, fmt.Errorf("创建 WebView2 配置目录失败: %w", err)
		}
	}

	initWV2Callbacks()
	w := &WebView2Window{
		opt:   opt,
		done:  make(chan struct{}),
		ready: make(chan error, 1),
	}
	w.envHandler.vtbl = &wv2EnvHandlerVtbl
	w.envHandler.host = w
	w.ctrlHandler.vtbl = &wv2CtrlHandlerVtbl
	w.ctrlHandler.host = w
	w.msgHandler.vtbl = &wv2MsgHandlerVtbl
	w.msgHandler.host = w
	w.newWinHandler.vtbl = &wv2NewWinHandlerVtbl
	w.newWinHandler.host = w
	w.navStartHandler.vtbl = &wv2NavStartHandlerVtbl
	w.navStartHandler.host = w

	go w.runLoop(dllPath)

	timer := time.NewTimer(12 * time.Second)
	defer timer.Stop()
	select {
	case err := <-w.ready:
		if err != nil {
			<-w.done
			return nil, err
		}
		return w, nil
	case <-timer.C:
		w.Close()
		<-w.done
		return nil, errors.New("WebView2 窗口初始化超时")
	}
}

// FindWebView2DLL locates EmbeddedBrowserWebView.dll from an installed Microsoft Edge WebView2 Runtime.
func FindWebView2DLL() (string, error) {
	archDir := "x64"
	switch runtime.GOARCH {
	case "arm64":
		archDir = "arm64"
	case "386":
		archDir = "x86"
	}
	const clientKey = `SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}`
	const wow64_32, wow64_64 = 0x0200, 0x0100

	var bases []string
	for _, rootKey := range []syscall.Handle{syscall.HKEY_LOCAL_MACHINE, syscall.HKEY_CURRENT_USER} {
		for _, view := range []uint32{wow64_32, wow64_64} {
			if loc := wv2RegString(rootKey, clientKey, "location", view); loc != "" {
				bases = append(bases, loc)
			}
			if pv := wv2RegString(rootKey, clientKey, "pv", view); pv != "" {
				for _, env := range []string{"ProgramFiles(x86)", "ProgramFiles", "LOCALAPPDATA"} {
					if dir := os.Getenv(env); dir != "" {
						cand := filepath.Join(dir, `Microsoft\EdgeWebView\Application`, pv, "EBWebView", archDir, "EmbeddedBrowserWebView.dll")
						if wv2IsFile(cand) {
							return cand, nil
						}
					}
				}
			}
		}
	}
	for _, env := range []string{"ProgramFiles(x86)", "ProgramFiles", "LOCALAPPDATA"} {
		if dir := os.Getenv(env); dir != "" {
			bases = append(bases, filepath.Join(dir, `Microsoft\EdgeWebView\Application`))
		}
	}
	var bestVer []int
	var bestPath string
	for _, base := range bases {
		entries, err := os.ReadDir(base)
		if err != nil {
			continue
		}
		for _, e := range entries {
			if !e.IsDir() {
				continue
			}
			ver, ok := parseDotVersion(e.Name())
			if !ok {
				continue
			}
			cand := filepath.Join(base, e.Name(), "EBWebView", archDir, "EmbeddedBrowserWebView.dll")
			if !wv2IsFile(cand) {
				continue
			}
			if bestPath == "" || compareDotVersion(ver, bestVer) > 0 {
				bestVer = ver
				bestPath = cand
			}
		}
	}
	if bestPath != "" {
		return bestPath, nil
	}
	return "", ErrWebView2NotFound
}

func parseDotVersion(name string) ([]int, bool) {
	parts := strings.Split(name, ".")
	if len(parts) < 2 {
		return nil, false
	}
	nums := make([]int, len(parts))
	for i, p := range parts {
		n, err := strconv.Atoi(p)
		if err != nil || n < 0 {
			return nil, false
		}
		nums[i] = n
	}
	return nums, true
}

func compareDotVersion(a, b []int) int {
	n := max(len(a), len(b))
	for i := range n {
		va, vb := 0, 0
		if i < len(a) {
			va = a[i]
		}
		if i < len(b) {
			vb = b[i]
		}
		if va != vb {
			if va > vb {
				return 1
			}
			return -1
		}
	}
	return 0
}

func wv2IsFile(p string) bool {
	st, err := os.Stat(p)
	return err == nil && st.Mode().IsRegular()
}

func wv2RegString(root syscall.Handle, path, valueName string, view uint32) string {
	p, err := syscall.UTF16PtrFromString(path)
	if err != nil {
		return ""
	}
	var k syscall.Handle
	if syscall.RegOpenKeyEx(root, p, 0, syscall.KEY_QUERY_VALUE|view, &k) != nil {
		return ""
	}
	defer syscall.RegCloseKey(k)
	v, err := syscall.UTF16PtrFromString(valueName)
	if err != nil {
		return ""
	}
	var typ, size uint32
	if syscall.RegQueryValueEx(k, v, nil, &typ, nil, &size) != nil || size < 2 || size > 64<<10 {
		return ""
	}
	if typ != syscall.REG_SZ && typ != syscall.REG_EXPAND_SZ {
		return ""
	}
	buf := make([]uint16, size/2+1)
	if syscall.RegQueryValueEx(k, v, nil, &typ, (*byte)(unsafe.Pointer(&buf[0])), &size) != nil {
		return ""
	}
	return strings.Trim(strings.TrimSpace(syscall.UTF16ToString(buf)), `"`)
}

// ---- Win32 + COM Runtime Loop ------------------------------------------------------------------------------------

const (
	wv2ClassName = "ModAVDWebView2Host"

	wsOverlappedWindow = 0x00CF0000
	wsClipChildren     = 0x02000000
	cwUseDefault       = 0x80000000

	swMinimize = 6
	swRestore  = 9
	swMaximize = 3

	wmMove          = 0x0003
	wmSize          = 0x0005
	wmActivate      = 0x0006
	wmQuit          = 0x0012
	wmGetMinMaxInfo = 0x0024
	wmNCCalcSize    = 0x0083
	wmNCLButtonDown = 0x00A1
	wmMoving        = 0x0216
	wmDPIChanged    = 0x02E0
	wmAppBase       = 0x8000
	wmWV2Show       = wmAppBase + 1
	wmWV2Hide       = wmAppBase + 2
	wmWV2Toggle     = wmAppBase + 3
	wmWV2Close      = wmAppBase + 4

	htCaption     = 2
	htLeft        = 10
	htRight       = 11
	htTop         = 12
	htTopLeft     = 13
	htTopRight    = 14
	htBottom      = 15
	htBottomLeft  = 16
	htBottomRight = 17

	smCXSizeFrame    = 32
	smCYSizeFrame    = 33
	smCXPaddedBorder = 92

	swpFrameChanged = 0x0020

	dwmwaUseImmersiveDarkMode   = 20
	dwmwaWindowCornerPreference = 33
	dwmwcpRound                 = 2

	monitorDefaultToNearest = 2
	coinitApartmentThreaded = 0x2
)

type wv2Rect struct {
	Left, Top, Right, Bottom int32
}

type wv2Point struct {
	X, Y int32
}

type wv2MinMaxInfo struct {
	Reserved     wv2Point
	MaxSize      wv2Point
	MaxPosition  wv2Point
	MinTrackSize wv2Point
	MaxTrackSize wv2Point
}

type wv2Margins struct {
	Left, Right, Top, Bottom int32
}

type wv2MonitorInfo struct {
	Size    uint32
	Monitor wv2Rect
	Work    wv2Rect
	Flags   uint32
}

type wv2WndClassEx struct {
	Size       uint32
	Style      uint32
	WndProc    uintptr
	ClsExtra   int32
	WndExtra   int32
	Instance   uintptr
	Icon       uintptr
	Cursor     uintptr
	Background uintptr
	MenuName   *uint16
	ClassName  *uint16
	IconSm     uintptr
}

type wv2Msg struct {
	Hwnd    uintptr
	Message uint32
	WParam  uintptr
	LParam  uintptr
	Time    uint32
	Pt      wv2Point
}

var (
	wv2User32   = syscall.NewLazyDLL("user32.dll")
	wv2Kernel32 = syscall.NewLazyDLL("kernel32.dll")
	wv2Ole32    = syscall.NewLazyDLL("ole32.dll")
	wv2Dwmapi   = syscall.NewLazyDLL("dwmapi.dll")

	wv2GetModuleHandleW         = wv2Kernel32.NewProc("GetModuleHandleW")
	wv2RegisterClassExW         = wv2User32.NewProc("RegisterClassExW")
	wv2CreateWindowExW          = wv2User32.NewProc("CreateWindowExW")
	wv2DefWindowProcW           = wv2User32.NewProc("DefWindowProcW")
	wv2DestroyWindow            = wv2User32.NewProc("DestroyWindow")
	wv2ShowWindow               = wv2User32.NewProc("ShowWindow")
	wv2UpdateWindow             = wv2User32.NewProc("UpdateWindow")
	wv2SetWindowPos             = wv2User32.NewProc("SetWindowPos")
	wv2GetClientRect            = wv2User32.NewProc("GetClientRect")
	wv2GetSystemMetrics         = wv2User32.NewProc("GetSystemMetrics")
	wv2IsZoomed                 = wv2User32.NewProc("IsZoomed")
	wv2IsIconic                 = wv2User32.NewProc("IsIconic")
	wv2IsWindowVisible          = wv2User32.NewProc("IsWindowVisible")
	wv2SetForegroundWindow      = wv2User32.NewProc("SetForegroundWindow")
	wv2ReleaseCapture           = wv2User32.NewProc("ReleaseCapture")
	wv2PostMessageW             = wv2User32.NewProc("PostMessageW")
	wv2PostQuitMessage          = wv2User32.NewProc("PostQuitMessage")
	wv2GetMessageW              = wv2User32.NewProc("GetMessageW")
	wv2TranslateMessage         = wv2User32.NewProc("TranslateMessage")
	wv2DispatchMessageW         = wv2User32.NewProc("DispatchMessageW")
	wv2LoadCursorW              = wv2User32.NewProc("LoadCursorW")
	wv2LoadIconW                = wv2User32.NewProc("LoadIconW")
	wv2MonitorFromWindow        = wv2User32.NewProc("MonitorFromWindow")
	wv2GetMonitorInfoW          = wv2User32.NewProc("GetMonitorInfoW")
	wv2GetDpiForWindow          = wv2User32.NewProc("GetDpiForWindow")
	wv2CoInitializeEx           = wv2Ole32.NewProc("CoInitializeEx")
	wv2CoUninitialize           = wv2Ole32.NewProc("CoUninitialize")
	wv2CoTaskMemFree            = wv2Ole32.NewProc("CoTaskMemFree")
	wv2DwmSetWindowAttribute    = wv2Dwmapi.NewProc("DwmSetWindowAttribute")
	wv2DwmExtendFrameIntoClient = wv2Dwmapi.NewProc("DwmExtendFrameIntoClientArea")
)

var (
	wv2HostsMu sync.RWMutex
	wv2Hosts   = map[uintptr]*WebView2Window{}

	wv2InitOnce            sync.Once
	wv2ClassRegOnce        sync.Once
	wv2ClassRegErr         error
	wv2WndProcCB           uintptr
	wv2EnvHandlerVtbl      comHandlerVtbl
	wv2CtrlHandlerVtbl     comHandlerVtbl
	wv2MsgHandlerVtbl      comHandlerVtbl
	wv2NewWinHandlerVtbl   comHandlerVtbl
	wv2NavStartHandlerVtbl comHandlerVtbl
)

func initWV2Callbacks() {
	wv2InitOnce.Do(func() {
		wv2WndProcCB = syscall.NewCallback(wv2WndProc)
		qi := syscall.NewCallback(comQueryInterface)
		addRef := syscall.NewCallback(comAddRef)
		release := syscall.NewCallback(comRelease)

		wv2EnvHandlerVtbl = comHandlerVtbl{
			QueryInterface: qi,
			AddRef:         addRef,
			Release:        release,
			Invoke:         syscall.NewCallback(comEnvCompletedInvoke),
		}
		wv2CtrlHandlerVtbl = comHandlerVtbl{
			QueryInterface: qi,
			AddRef:         addRef,
			Release:        release,
			Invoke:         syscall.NewCallback(comCtrlCompletedInvoke),
		}
		wv2MsgHandlerVtbl = comHandlerVtbl{
			QueryInterface: qi,
			AddRef:         addRef,
			Release:        release,
			Invoke:         syscall.NewCallback(comWebMsgInvoke),
		}
		wv2NewWinHandlerVtbl = comHandlerVtbl{
			QueryInterface: qi,
			AddRef:         addRef,
			Release:        release,
			Invoke:         syscall.NewCallback(comNewWinInvoke),
		}
		wv2NavStartHandlerVtbl = comHandlerVtbl{
			QueryInterface: qi,
			AddRef:         addRef,
			Release:        release,
			Invoke:         syscall.NewCallback(comNavStartInvoke),
		}
	})
}

func registerWV2Class(hInstance uintptr) error {
	wv2ClassRegOnce.Do(func() {
		clsName, err := syscall.UTF16PtrFromString(wv2ClassName)
		if err != nil {
			wv2ClassRegErr = err
			return
		}
		const idcArrow = 32512
		const idiApplication = 32512
		cursor, _, _ := wv2LoadCursorW.Call(0, idcArrow)
		icon, _, _ := wv2LoadIconW.Call(hInstance, 1) // winres icon ID 1
		if icon == 0 {
			icon, _, _ = wv2LoadIconW.Call(0, idiApplication)
		}
		wc := wv2WndClassEx{
			Size:      uint32(unsafe.Sizeof(wv2WndClassEx{})),
			Style:     0x0003, // CS_HREDRAW | CS_VREDRAW
			WndProc:   wv2WndProcCB,
			Instance:  hInstance,
			Icon:      icon,
			IconSm:    icon,
			Cursor:    cursor,
			ClassName: clsName,
		}
		atom, _, regErr := wv2RegisterClassExW.Call(uintptr(unsafe.Pointer(&wc)))
		if atom == 0 {
			wv2ClassRegErr = fmt.Errorf("RegisterClassExW: %w", regErr)
		}
	})
	return wv2ClassRegErr
}

func (w *WebView2Window) runLoop(dllPath string) {
	defer close(w.done)
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()

	hr, _, _ := wv2CoInitializeEx.Call(0, coinitApartmentThreaded)
	if int32(hr) >= 0 {
		defer wv2CoUninitialize.Call()
	}

	hInstance, _, _ := wv2GetModuleHandleW.Call(0)
	if err := registerWV2Class(hInstance); err != nil {
		w.signalReady(err)
		return
	}

	clsName, _ := syscall.UTF16PtrFromString(wv2ClassName)
	title, _ := syscall.UTF16PtrFromString(w.opt.Title)
	hwnd, _, createErr := wv2CreateWindowExW.Call(
		0,
		uintptr(unsafe.Pointer(clsName)),
		uintptr(unsafe.Pointer(title)),
		wsOverlappedWindow|wsClipChildren,
		cwUseDefault, cwUseDefault,
		uintptr(w.opt.Width), uintptr(w.opt.Height),
		0, 0, hInstance, 0,
	)
	if hwnd == 0 {
		w.signalReady(fmt.Errorf("CreateWindowExW: %w", createErr))
		return
	}

	w.mu.Lock()
	w.hwnd = hwnd
	w.mu.Unlock()
	wv2HostsMu.Lock()
	wv2Hosts[hwnd] = w
	wv2HostsMu.Unlock()

	defer func() {
		wv2HostsMu.Lock()
		delete(wv2Hosts, hwnd)
		wv2HostsMu.Unlock()
		w.releaseCOM()
		w.mu.Lock()
		w.closed = true
		w.hwnd = 0
		w.mu.Unlock()
	}()

	// Enable Win11 rounded corners + native DWM shadow on frameless window.
	pref := uint32(dwmwcpRound)
	if wv2DwmSetWindowAttribute.Find() == nil {
		wv2DwmSetWindowAttribute.Call(hwnd, dwmwaWindowCornerPreference, uintptr(unsafe.Pointer(&pref)), 4)
	}
	if wv2DwmExtendFrameIntoClient.Find() == nil {
		margins := wv2Margins{Left: 0, Right: 0, Top: 1, Bottom: 0}
		wv2DwmExtendFrameIntoClient.Call(hwnd, uintptr(unsafe.Pointer(&margins)))
	}
	// Apply WM_NCCALCSIZE immediately so native titlebar is stripped before first show.
	wv2SetWindowPos.Call(hwnd, 0, 0, 0, 0, 0, swpFrameChanged|swpNoMove|swpNoSize|swpNoZOrder|swpNoActivate)

	// Load EmbeddedBrowserWebView.dll and create CoreWebView2Environment asynchronously.
	dll, err := syscall.LoadDLL(dllPath)
	if err != nil {
		wv2DestroyWindow.Call(hwnd)
		w.signalReady(fmt.Errorf("加载 EmbeddedBrowserWebView.dll 失败: %w", err))
		return
	}
	createProc, err := dll.FindProc("CreateWebViewEnvironmentWithOptionsInternal")
	if err != nil {
		wv2DestroyWindow.Call(hwnd)
		w.signalReady(fmt.Errorf("缺少 CreateWebViewEnvironmentWithOptionsInternal: %w", err))
		return
	}

	var userDataPtr uintptr
	var userDataUTF16 *uint16
	if w.opt.UserDataDir != "" {
		userDataUTF16, err = syscall.UTF16PtrFromString(w.opt.UserDataDir)
		if err != nil {
			wv2DestroyWindow.Call(hwnd)
			w.signalReady(err)
			return
		}
		userDataPtr = uintptr(unsafe.Pointer(userDataUTF16))
	}

	// Prevent host environment variables from overriding browser args / debugger pipes.
	_ = os.Setenv("WEBVIEW2_PIPE_FOR_SCRIPT_DEBUGGER", "")
	_ = os.Setenv("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS", "")

	const runtimeInstalled = 0
	const unknownFlag = 1
	envHR, _, _ := createProc.Call(
		uintptr(unknownFlag),
		uintptr(runtimeInstalled),
		userDataPtr,
		0,
		uintptr(unsafe.Pointer(&w.envHandler)),
	)
	runtime.KeepAlive(userDataUTF16)
	if int32(envHR) < 0 {
		wv2DestroyWindow.Call(hwnd)
		w.signalReady(fmt.Errorf("创建 WebView2 环境失败 (0x%08x)", uint32(envHR)))
		return
	}

	var msg wv2Msg
	for {
		ret, _, _ := wv2GetMessageW.Call(uintptr(unsafe.Pointer(&msg)), 0, 0, 0)
		if int32(ret) <= 0 {
			break
		}
		wv2TranslateMessage.Call(uintptr(unsafe.Pointer(&msg)))
		wv2DispatchMessageW.Call(uintptr(unsafe.Pointer(&msg)))
	}
	w.signalReady(errors.New("WebView2 窗口在初始化完成前退出"))
}

func (w *WebView2Window) releaseCOM() {
	if w.controller != nil {
		w.controller.Close()
		w.controller.Release()
		w.controller = nil
	}
	if w.webview != nil {
		w.webview.Release()
		w.webview = nil
	}
	if w.env != nil {
		w.env.Release()
		w.env = nil
	}
}

func (w *WebView2Window) syncBounds() {
	if w.controller == nil || w.hwnd == 0 {
		return
	}
	var rc wv2Rect
	wv2GetClientRect.Call(w.hwnd, uintptr(unsafe.Pointer(&rc)))
	w.controller.PutBounds(rc)
}

func (w *WebView2Window) pushWindowState() {
	if w.webview == nil || w.hwnd == 0 {
		return
	}
	z, _, _ := wv2IsZoomed.Call(w.hwnd)
	maxed := z != 0
	w.mu.Lock()
	w.maximized = maxed
	w.mu.Unlock()
	payload := fmt.Sprintf(`{"type":"windowState","maximized":%t}`, maxed)
	w.webview.PostWebMessageAsJSON(payload)
}

func (w *WebView2Window) setDarkFrame(dark bool) {
	if w.hwnd == 0 || wv2DwmSetWindowAttribute.Find() != nil {
		return
	}
	var v uint32
	if dark {
		v = 1
	}
	wv2DwmSetWindowAttribute.Call(w.hwnd, dwmwaUseImmersiveDarkMode, uintptr(unsafe.Pointer(&v)), 4)
}

// hostMessage is the JSON protocol sent from Vue via window.chrome.webview.postMessage.
type hostMessage struct {
	Type string `json:"type"`
	Edge string `json:"edge,omitempty"`
	Dark bool   `json:"dark,omitempty"`
	URL  string `json:"url,omitempty"`
}

func isHTTPURL(raw string) bool {
	u, err := url.Parse(strings.TrimSpace(raw))
	if err != nil || u.Host == "" {
		return false
	}
	return strings.EqualFold(u.Scheme, "http") || strings.EqualFold(u.Scheme, "https")
}

func isExternalURL(baseURL, targetURL string) bool {
	if !isHTTPURL(targetURL) {
		return false
	}
	tu, err := url.Parse(strings.TrimSpace(targetURL))
	if err != nil {
		return false
	}
	bu, err := url.Parse(strings.TrimSpace(baseURL))
	if err == nil && bu.Host != "" && strings.EqualFold(bu.Scheme, tu.Scheme) && strings.EqualFold(bu.Host, tu.Host) {
		return false
	}
	return true
}

func (w *WebView2Window) openExternal(rawURL string) {
	u := strings.TrimSpace(rawURL)
	if !isHTTPURL(u) || w.opt.OnOpenExternal == nil {
		return
	}
	go w.opt.OnOpenExternal(u)
}

func parseHostMessage(raw string) (hostMessage, bool) {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return hostMessage{}, false
	}
	var msg hostMessage
	if err := json.Unmarshal([]byte(raw), &msg); err == nil && msg.Type != "" {
		return msg, true
	}
	// Handle JS passing JSON.stringify(...) to postMessage, which WebView2 wraps as a JSON string.
	var inner string
	if err := json.Unmarshal([]byte(raw), &inner); err != nil {
		return hostMessage{}, false
	}
	if err := json.Unmarshal([]byte(inner), &msg); err != nil {
		return hostMessage{}, false
	}
	return msg, msg.Type != ""
}

func resizeHitTest(edge string) uintptr {
	switch edge {
	case "left":
		return htLeft
	case "right":
		return htRight
	case "top":
		return htTop
	case "bottom":
		return htBottom
	case "top-left":
		return htTopLeft
	case "top-right":
		return htTopRight
	case "bottom-left":
		return htBottomLeft
	case "bottom-right":
		return htBottomRight
	default:
		return 0
	}
}

func (w *WebView2Window) handleWebMessage(rawJSON string) {
	msg, ok := parseHostMessage(rawJSON)
	if !ok || w.hwnd == 0 {
		return
	}
	switch msg.Type {
	case "drag":
		wv2ReleaseCapture.Call()
		wv2PostMessageW.Call(w.hwnd, wmNCLButtonDown, htCaption, 0)
	case "resize":
		if ht := resizeHitTest(msg.Edge); ht != 0 {
			wv2ReleaseCapture.Call()
			wv2PostMessageW.Call(w.hwnd, wmNCLButtonDown, ht, 0)
		}
	case "minimize":
		wv2ShowWindow.Call(w.hwnd, swMinimize)
	case "toggleMaximize":
		z, _, _ := wv2IsZoomed.Call(w.hwnd)
		if z != 0 {
			wv2ShowWindow.Call(w.hwnd, swRestore)
		} else {
			wv2ShowWindow.Call(w.hwnd, swMaximize)
		}
		w.pushWindowState()
	case "close":
		wv2PostMessageW.Call(w.hwnd, wmClose, 0, 0)
	case "theme":
		w.setDarkFrame(msg.Dark)
	case "ready":
		w.pushWindowState()
	case "openExternal":
		w.openExternal(msg.URL)
	}
}

func wv2WndProc(hwnd, msg, wParam uintptr, lParam unsafe.Pointer) uintptr {
	wv2HostsMu.RLock()
	w := wv2Hosts[hwnd]
	wv2HostsMu.RUnlock()
	if w == nil {
		r, _, _ := wv2DefWindowProcW.Call(hwnd, msg, wParam, uintptr(lParam))
		return r
	}

	switch msg {
	case wmNCCalcSize:
		if wParam != 0 && lParam != nil {
			// When maximized, inset client rect by monitor work area so content doesn't overflow off-screen.
			if z, _, _ := wv2IsZoomed.Call(hwnd); z != 0 {
				rc := (*wv2Rect)(lParam)
				mon, _, _ := wv2MonitorFromWindow.Call(hwnd, monitorDefaultToNearest)
				if mon != 0 {
					mi := wv2MonitorInfo{Size: uint32(unsafe.Sizeof(wv2MonitorInfo{}))}
					if ok, _, _ := wv2GetMonitorInfoW.Call(mon, uintptr(unsafe.Pointer(&mi))); ok != 0 {
						*rc = mi.Work
						return 0
					}
				}
				pad, _, _ := wv2GetSystemMetrics.Call(smCXPaddedBorder)
				fx, _, _ := wv2GetSystemMetrics.Call(smCXSizeFrame)
				fy, _, _ := wv2GetSystemMetrics.Call(smCYSizeFrame)
				bx := int32(fx + pad)
				by := int32(fy + pad)
				rc.Left += bx
				rc.Top += by
				rc.Right -= bx
				rc.Bottom -= by
			}
			return 0
		}
	case wmEraseBkgnd:
		return 1
	case wmGetMinMaxInfo:
		if lParam != nil {
			mmi := (*wv2MinMaxInfo)(lParam)
			scale := 1.0
			if wv2GetDpiForWindow.Find() == nil {
				if dpi, _, _ := wv2GetDpiForWindow.Call(hwnd); dpi > 0 {
					scale = float64(dpi) / 96.0
				}
			}
			mmi.MinTrackSize.X = int32(float64(w.opt.MinWidth) * scale)
			mmi.MinTrackSize.Y = int32(float64(w.opt.MinHeight) * scale)
		}
		return 0
	case wmSize:
		w.syncBounds()
		w.pushWindowState()
		return 0
	case wmMove, wmMoving:
		if w.controller != nil {
			w.controller.NotifyParentWindowPositionChanged()
		}
	case wmDPIChanged:
		if lParam != nil {
			suggested := (*wv2Rect)(lParam)
			wv2SetWindowPos.Call(hwnd, 0,
				uintptr(suggested.Left), uintptr(suggested.Top),
				uintptr(suggested.Right-suggested.Left), uintptr(suggested.Bottom-suggested.Top),
				swpNoZOrder|swpNoActivate)
		}
		w.syncBounds()
		return 0
	case wmActivate:
		if wParam != 0 && w.controller != nil {
			w.controller.MoveFocus(0)
		}
	case wmWV2Show:
		if ic, _, _ := wv2IsIconic.Call(hwnd); ic != 0 {
			wv2ShowWindow.Call(hwnd, swRestore)
		} else {
			wv2ShowWindow.Call(hwnd, swShow)
		}
		wv2SetForegroundWindow.Call(hwnd)
		return 0
	case wmWV2Hide:
		wv2ShowWindow.Call(hwnd, swHide)
		return 0
	case wmWV2Toggle:
		vis, _, _ := wv2IsWindowVisible.Call(hwnd)
		ic, _, _ := wv2IsIconic.Call(hwnd)
		if vis != 0 && ic == 0 {
			wv2ShowWindow.Call(hwnd, swHide)
		} else {
			if ic != 0 {
				wv2ShowWindow.Call(hwnd, swRestore)
			} else {
				wv2ShowWindow.Call(hwnd, swShow)
			}
			wv2SetForegroundWindow.Call(hwnd)
		}
		return 0
	case wmWV2Close, wmClose:
		wv2DestroyWindow.Call(hwnd)
		return 0
	case wmDestroy:
		w.releaseCOM()
		wv2PostQuitMessage.Call(0)
		return 0
	}

	r, _, _ := wv2DefWindowProcW.Call(hwnd, msg, wParam, uintptr(lParam))
	return r
}

// ---- Minimal COM Interface Definitions (verified against WebView2.h / go-webview2) -------------------------------

type comUnknownVtbl struct {
	QueryInterface uintptr
	AddRef         uintptr
	Release        uintptr
}

type comHandlerVtbl struct {
	QueryInterface uintptr
	AddRef         uintptr
	Release        uintptr
	Invoke         uintptr
}

type comEnvCompletedHandler struct {
	vtbl *comHandlerVtbl
	host *WebView2Window
}

type comCtrlCompletedHandler struct {
	vtbl *comHandlerVtbl
	host *WebView2Window
}

type comWebMsgHandler struct {
	vtbl *comHandlerVtbl
	host *WebView2Window
}

type comNewWinHandler struct {
	vtbl *comHandlerVtbl
	host *WebView2Window
}

type comNavStartHandler struct {
	vtbl *comHandlerVtbl
	host *WebView2Window
}

func comQueryInterface(this, _ uintptr, out *uintptr) uintptr {
	if out != nil {
		*out = this
	}
	return 0 // S_OK
}

func comAddRef(_ uintptr) uintptr  { return 1 }
func comRelease(_ uintptr) uintptr { return 1 }

func comEnvCompletedInvoke(h *comEnvCompletedHandler, hr uintptr, env *iCoreWebView2Environment) uintptr {
	if h == nil || h.host == nil {
		return 0
	}
	w := h.host
	if int32(hr) < 0 || env == nil {
		w.signalReady(fmt.Errorf("WebView2 环境初始化失败 (0x%08x)", uint32(hr)))
		wv2DestroyWindow.Call(w.hwnd)
		return 0
	}
	env.AddRef()
	w.env = env
	if createHR := env.CreateCoreWebView2Controller(w.hwnd, uintptr(unsafe.Pointer(&w.ctrlHandler))); int32(createHR) < 0 {
		w.signalReady(fmt.Errorf("创建 WebView2 控制器失败 (0x%08x)", uint32(createHR)))
		wv2DestroyWindow.Call(w.hwnd)
	}
	return 0
}

func comCtrlCompletedInvoke(h *comCtrlCompletedHandler, hr uintptr, ctrl *iCoreWebView2Controller) uintptr {
	if h == nil || h.host == nil {
		return 0
	}
	w := h.host
	if int32(hr) < 0 || ctrl == nil {
		w.signalReady(fmt.Errorf("WebView2 控制器初始化失败 (0x%08x)", uint32(hr)))
		wv2DestroyWindow.Call(w.hwnd)
		return 0
	}
	ctrl.AddRef()
	w.controller = ctrl

	wv, getHR := ctrl.GetCoreWebView2()
	if int32(getHR) < 0 || wv == nil {
		w.signalReady(fmt.Errorf("获取 CoreWebView2 失败 (0x%08x)", uint32(getHR)))
		wv2DestroyWindow.Call(w.hwnd)
		return 0
	}
	wv.AddRef()
	w.webview = wv

	if settings := wv.GetSettings(); settings != nil {
		settings.PutIsScriptEnabled(true)
		settings.PutIsWebMessageEnabled(true)
		settings.PutIsStatusBarEnabled(false)
		settings.PutAreDevToolsEnabled(w.opt.DevTools)
		settings.PutAreDefaultContextMenusEnabled(w.opt.DevTools)
		settings.PutIsZoomControlEnabled(false)
		settings.Release()
	}

	var msgToken, newWinToken, navStartToken int64
	wv.AddWebMessageReceived(uintptr(unsafe.Pointer(&w.msgHandler)), &msgToken)
	wv.AddNewWindowRequested(uintptr(unsafe.Pointer(&w.newWinHandler)), &newWinToken)
	wv.AddNavigationStarting(uintptr(unsafe.Pointer(&w.navStartHandler)), &navStartToken)
	w.syncBounds()
	ctrl.PutIsVisible(true)
	wv.Navigate(w.opt.URL)

	wv2ShowWindow.Call(w.hwnd, swShow)
	wv2UpdateWindow.Call(w.hwnd)
	wv2SetForegroundWindow.Call(w.hwnd)
	w.signalReady(nil)
	return 0
}

func comWebMsgInvoke(h *comWebMsgHandler, _ uintptr, args *iCoreWebView2WebMessageReceivedEventArgs) uintptr {
	if h == nil || h.host == nil || args == nil {
		return 0
	}
	if raw, ok := args.GetWebMessageAsJSON(); ok {
		h.host.handleWebMessage(raw)
	}
	return 0
}

func comNewWinInvoke(h *comNewWinHandler, _ uintptr, args *iCoreWebView2NewWindowRequestedEventArgs) uintptr {
	if h == nil || h.host == nil || args == nil {
		return 0
	}
	// Always suppress embedded WebView2 popups and hand http/https targets to the user's default browser.
	args.PutHandled(true)
	if uri, ok := args.GetUri(); ok {
		h.host.openExternal(uri)
	}
	return 0
}

func comNavStartInvoke(h *comNavStartHandler, _ uintptr, args *iCoreWebView2NavigationStartingEventArgs) uintptr {
	if h == nil || h.host == nil || args == nil {
		return 0
	}
	if uri, ok := args.GetUri(); ok && isExternalURL(h.host.opt.URL, uri) {
		args.PutCancel(true)
		h.host.openExternal(uri)
	}
	return 0
}

// ICoreWebView2Environment
type iCoreWebView2EnvironmentVtbl struct {
	comUnknownVtbl
	CreateCoreWebView2Controller     uintptr
	CreateWebResourceResponse        uintptr
	GetBrowserVersionString          uintptr
	AddNewBrowserVersionAvailable    uintptr
	RemoveNewBrowserVersionAvailable uintptr
}

type iCoreWebView2Environment struct {
	vtbl *iCoreWebView2EnvironmentVtbl
}

func (e *iCoreWebView2Environment) AddRef() {
	syscall.SyscallN(e.vtbl.AddRef, uintptr(unsafe.Pointer(e)))
}
func (e *iCoreWebView2Environment) Release() {
	syscall.SyscallN(e.vtbl.Release, uintptr(unsafe.Pointer(e)))
}

func (e *iCoreWebView2Environment) CreateCoreWebView2Controller(hwnd, handler uintptr) uintptr {
	r, _, _ := syscall.SyscallN(e.vtbl.CreateCoreWebView2Controller, uintptr(unsafe.Pointer(e)), hwnd, handler)
	return r
}

// ICoreWebView2Controller (exact vtable order from WebView2.h)
type iCoreWebView2ControllerVtbl struct {
	comUnknownVtbl
	GetIsVisible                      uintptr
	PutIsVisible                      uintptr
	GetBounds                         uintptr
	PutBounds                         uintptr
	GetZoomFactor                     uintptr
	PutZoomFactor                     uintptr
	AddZoomFactorChanged              uintptr
	RemoveZoomFactorChanged           uintptr
	SetBoundsAndZoomFactor            uintptr
	MoveFocus                         uintptr
	AddMoveFocusRequested             uintptr
	RemoveMoveFocusRequested          uintptr
	AddGotFocus                       uintptr
	RemoveGotFocus                    uintptr
	AddLostFocus                      uintptr
	RemoveLostFocus                   uintptr
	AddAcceleratorKeyPressed          uintptr
	RemoveAcceleratorKeyPressed       uintptr
	GetParentWindow                   uintptr
	PutParentWindow                   uintptr
	NotifyParentWindowPositionChanged uintptr
	Close                             uintptr
	GetCoreWebView2                   uintptr
}

type iCoreWebView2Controller struct {
	vtbl *iCoreWebView2ControllerVtbl
}

func (c *iCoreWebView2Controller) AddRef() {
	syscall.SyscallN(c.vtbl.AddRef, uintptr(unsafe.Pointer(c)))
}
func (c *iCoreWebView2Controller) Release() {
	syscall.SyscallN(c.vtbl.Release, uintptr(unsafe.Pointer(c)))
}
func (c *iCoreWebView2Controller) Close() { syscall.SyscallN(c.vtbl.Close, uintptr(unsafe.Pointer(c))) }

func (c *iCoreWebView2Controller) PutIsVisible(v bool) {
	var b uintptr
	if v {
		b = 1
	}
	syscall.SyscallN(c.vtbl.PutIsVisible, uintptr(unsafe.Pointer(c)), b)
}

func (c *iCoreWebView2Controller) PutBounds(rc wv2Rect) {
	syscall.SyscallN(c.vtbl.PutBounds, uintptr(unsafe.Pointer(c)), uintptr(unsafe.Pointer(&rc)))
}

func (c *iCoreWebView2Controller) MoveFocus(reason uintptr) {
	syscall.SyscallN(c.vtbl.MoveFocus, uintptr(unsafe.Pointer(c)), reason)
}

func (c *iCoreWebView2Controller) NotifyParentWindowPositionChanged() {
	syscall.SyscallN(c.vtbl.NotifyParentWindowPositionChanged, uintptr(unsafe.Pointer(c)))
}

func (c *iCoreWebView2Controller) GetCoreWebView2() (*iCoreWebView2, uintptr) {
	var wv *iCoreWebView2
	hr, _, _ := syscall.SyscallN(c.vtbl.GetCoreWebView2, uintptr(unsafe.Pointer(c)), uintptr(unsafe.Pointer(&wv)))
	return wv, hr
}

// ICoreWebView2 (exact vtable order from WebView2.h)
type iCoreWebView2Vtbl struct {
	comUnknownVtbl
	GetSettings                            uintptr
	GetSource                              uintptr
	Navigate                               uintptr
	NavigateToString                       uintptr
	AddNavigationStarting                  uintptr
	RemoveNavigationStarting               uintptr
	AddContentLoading                      uintptr
	RemoveContentLoading                   uintptr
	AddSourceChanged                       uintptr
	RemoveSourceChanged                    uintptr
	AddHistoryChanged                      uintptr
	RemoveHistoryChanged                   uintptr
	AddNavigationCompleted                 uintptr
	RemoveNavigationCompleted              uintptr
	AddFrameNavigationStarting             uintptr
	RemoveFrameNavigationStarting          uintptr
	AddFrameNavigationCompleted            uintptr
	RemoveFrameNavigationCompleted         uintptr
	AddScriptDialogOpening                 uintptr
	RemoveScriptDialogOpening              uintptr
	AddPermissionRequested                 uintptr
	RemovePermissionRequested              uintptr
	AddProcessFailed                       uintptr
	RemoveProcessFailed                    uintptr
	AddScriptToExecuteOnDocumentCreated    uintptr
	RemoveScriptToExecuteOnDocumentCreated uintptr
	ExecuteScript                          uintptr
	CapturePreview                         uintptr
	Reload                                 uintptr
	PostWebMessageAsJSON                   uintptr
	PostWebMessageAsString                 uintptr
	AddWebMessageReceived                  uintptr
	RemoveWebMessageReceived               uintptr
	CallDevToolsProtocolMethod             uintptr
	GetBrowserProcessID                    uintptr
	GetCanGoBack                           uintptr
	GetCanGoForward                        uintptr
	GoBack                                 uintptr
	GoForward                              uintptr
	GetDevToolsProtocolEventReceiver       uintptr
	Stop                                   uintptr
	AddNewWindowRequested                  uintptr
	RemoveNewWindowRequested               uintptr
}

type iCoreWebView2 struct {
	vtbl *iCoreWebView2Vtbl
}

func (v *iCoreWebView2) AddRef()  { syscall.SyscallN(v.vtbl.AddRef, uintptr(unsafe.Pointer(v))) }
func (v *iCoreWebView2) Release() { syscall.SyscallN(v.vtbl.Release, uintptr(unsafe.Pointer(v))) }

func (v *iCoreWebView2) GetSettings() *iCoreWebView2Settings {
	var s *iCoreWebView2Settings
	hr, _, _ := syscall.SyscallN(v.vtbl.GetSettings, uintptr(unsafe.Pointer(v)), uintptr(unsafe.Pointer(&s)))
	if int32(hr) < 0 {
		return nil
	}
	return s
}

func (v *iCoreWebView2) Navigate(url string) {
	u, err := syscall.UTF16PtrFromString(url)
	if err != nil {
		return
	}
	syscall.SyscallN(v.vtbl.Navigate, uintptr(unsafe.Pointer(v)), uintptr(unsafe.Pointer(u)))
	runtime.KeepAlive(u)
}

func (v *iCoreWebView2) PostWebMessageAsJSON(payload string) {
	p, err := syscall.UTF16PtrFromString(payload)
	if err != nil {
		return
	}
	syscall.SyscallN(v.vtbl.PostWebMessageAsJSON, uintptr(unsafe.Pointer(v)), uintptr(unsafe.Pointer(p)))
	runtime.KeepAlive(p)
}

func (v *iCoreWebView2) AddWebMessageReceived(handler uintptr, token *int64) {
	syscall.SyscallN(v.vtbl.AddWebMessageReceived, uintptr(unsafe.Pointer(v)), handler, uintptr(unsafe.Pointer(token)))
}

func (v *iCoreWebView2) AddNewWindowRequested(handler uintptr, token *int64) {
	syscall.SyscallN(v.vtbl.AddNewWindowRequested, uintptr(unsafe.Pointer(v)), handler, uintptr(unsafe.Pointer(token)))
}

func (v *iCoreWebView2) AddNavigationStarting(handler uintptr, token *int64) {
	syscall.SyscallN(v.vtbl.AddNavigationStarting, uintptr(unsafe.Pointer(v)), handler, uintptr(unsafe.Pointer(token)))
}

// ICoreWebView2Settings (exact vtable order from WebView2.h)
type iCoreWebView2SettingsVtbl struct {
	comUnknownVtbl
	GetIsScriptEnabled                uintptr
	PutIsScriptEnabled                uintptr
	GetIsWebMessageEnabled            uintptr
	PutIsWebMessageEnabled            uintptr
	GetAreDefaultScriptDialogsEnabled uintptr
	PutAreDefaultScriptDialogsEnabled uintptr
	GetIsStatusBarEnabled             uintptr
	PutIsStatusBarEnabled             uintptr
	GetAreDevToolsEnabled             uintptr
	PutAreDevToolsEnabled             uintptr
	GetAreDefaultContextMenusEnabled  uintptr
	PutAreDefaultContextMenusEnabled  uintptr
	GetAreHostObjectsAllowed          uintptr
	PutAreHostObjectsAllowed          uintptr
	GetIsZoomControlEnabled           uintptr
	PutIsZoomControlEnabled           uintptr
	GetIsBuiltInErrorPageEnabled      uintptr
	PutIsBuiltInErrorPageEnabled      uintptr
}

type iCoreWebView2Settings struct {
	vtbl *iCoreWebView2SettingsVtbl
}

func (s *iCoreWebView2Settings) Release() {
	syscall.SyscallN(s.vtbl.Release, uintptr(unsafe.Pointer(s)))
}

func (s *iCoreWebView2Settings) putBool(proc uintptr, v bool) {
	var b uintptr
	if v {
		b = 1
	}
	syscall.SyscallN(proc, uintptr(unsafe.Pointer(s)), b)
}

func (s *iCoreWebView2Settings) PutIsScriptEnabled(v bool) { s.putBool(s.vtbl.PutIsScriptEnabled, v) }
func (s *iCoreWebView2Settings) PutIsWebMessageEnabled(v bool) {
	s.putBool(s.vtbl.PutIsWebMessageEnabled, v)
}
func (s *iCoreWebView2Settings) PutIsStatusBarEnabled(v bool) {
	s.putBool(s.vtbl.PutIsStatusBarEnabled, v)
}
func (s *iCoreWebView2Settings) PutAreDevToolsEnabled(v bool) {
	s.putBool(s.vtbl.PutAreDevToolsEnabled, v)
}
func (s *iCoreWebView2Settings) PutAreDefaultContextMenusEnabled(v bool) {
	s.putBool(s.vtbl.PutAreDefaultContextMenusEnabled, v)
}
func (s *iCoreWebView2Settings) PutIsZoomControlEnabled(v bool) {
	s.putBool(s.vtbl.PutIsZoomControlEnabled, v)
}

// ICoreWebView2WebMessageReceivedEventArgs
type iCoreWebView2WebMessageReceivedEventArgsVtbl struct {
	comUnknownVtbl
	GetSource                uintptr
	GetWebMessageAsJSON      uintptr
	TryGetWebMessageAsString uintptr
}

type iCoreWebView2WebMessageReceivedEventArgs struct {
	vtbl *iCoreWebView2WebMessageReceivedEventArgsVtbl
}

func (a *iCoreWebView2WebMessageReceivedEventArgs) GetWebMessageAsJSON() (string, bool) {
	var ptr *uint16
	hr, _, _ := syscall.SyscallN(a.vtbl.GetWebMessageAsJSON, uintptr(unsafe.Pointer(a)), uintptr(unsafe.Pointer(&ptr)))
	if int32(hr) < 0 || ptr == nil {
		return "", false
	}
	defer wv2CoTaskMemFree.Call(uintptr(unsafe.Pointer(ptr)))
	return wv2UTF16PtrToString(ptr), true
}

// ICoreWebView2NewWindowRequestedEventArgs (exact vtable order from WebView2.h)
type iCoreWebView2NewWindowRequestedEventArgsVtbl struct {
	comUnknownVtbl
	GetUri             uintptr
	PutNewWindow       uintptr
	GetNewWindow       uintptr
	PutHandled         uintptr
	GetHandled         uintptr
	GetIsUserInitiated uintptr
	GetDeferral        uintptr
}

type iCoreWebView2NewWindowRequestedEventArgs struct {
	vtbl *iCoreWebView2NewWindowRequestedEventArgsVtbl
}

func (a *iCoreWebView2NewWindowRequestedEventArgs) GetUri() (string, bool) {
	var ptr *uint16
	hr, _, _ := syscall.SyscallN(a.vtbl.GetUri, uintptr(unsafe.Pointer(a)), uintptr(unsafe.Pointer(&ptr)))
	if int32(hr) < 0 || ptr == nil {
		return "", false
	}
	defer wv2CoTaskMemFree.Call(uintptr(unsafe.Pointer(ptr)))
	return wv2UTF16PtrToString(ptr), true
}

func (a *iCoreWebView2NewWindowRequestedEventArgs) PutHandled(handled bool) {
	var b uintptr
	if handled {
		b = 1
	}
	syscall.SyscallN(a.vtbl.PutHandled, uintptr(unsafe.Pointer(a)), b)
}

// ICoreWebView2NavigationStartingEventArgs (exact vtable order from WebView2.h)
type iCoreWebView2NavigationStartingEventArgsVtbl struct {
	comUnknownVtbl
	GetUri             uintptr
	GetIsUserInitiated uintptr
	GetIsRedirected    uintptr
	GetRequestHeaders  uintptr
	GetCancel          uintptr
	PutCancel          uintptr
	GetNavigationId    uintptr
}

type iCoreWebView2NavigationStartingEventArgs struct {
	vtbl *iCoreWebView2NavigationStartingEventArgsVtbl
}

func (a *iCoreWebView2NavigationStartingEventArgs) GetUri() (string, bool) {
	var ptr *uint16
	hr, _, _ := syscall.SyscallN(a.vtbl.GetUri, uintptr(unsafe.Pointer(a)), uintptr(unsafe.Pointer(&ptr)))
	if int32(hr) < 0 || ptr == nil {
		return "", false
	}
	defer wv2CoTaskMemFree.Call(uintptr(unsafe.Pointer(ptr)))
	return wv2UTF16PtrToString(ptr), true
}

func (a *iCoreWebView2NavigationStartingEventArgs) PutCancel(cancel bool) {
	var b uintptr
	if cancel {
		b = 1
	}
	syscall.SyscallN(a.vtbl.PutCancel, uintptr(unsafe.Pointer(a)), b)
}

func wv2UTF16PtrToString(p *uint16) string {
	if p == nil {
		return ""
	}
	const maxLen = 64 << 10
	s := unsafe.Slice(p, maxLen)
	for i, v := range s {
		if v == 0 {
			return syscall.UTF16ToString(s[:i])
		}
	}
	return syscall.UTF16ToString(s)
}
