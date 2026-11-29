package emu

import (
	"context"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"sort"
	"strings"
	"time"

	"modavd/internal/adb"
	"modavd/internal/avd"
	"modavd/internal/components"
	"modavd/internal/errs"
	"modavd/internal/jsonord"
	"modavd/internal/kernelsu"
	"modavd/internal/root"
)

const (
	kernelSUMetaKey     = "kernelsu"
	kernelSURamdiskName = "modavd-ramdisk.img"
	kernelSUGuestTmpDir = "/data/local/tmp/modavd-ksu"
	kernelSUPushTimeout = 3 * time.Minute
	kernelSUCmdTimeout  = 3 * time.Minute
	kernelSUAppPackage  = "me.weishu.kernelsu"
)

// Values of errs.Reason on KernelSU refusals.
const (
	KernelSUReasonFiles        = "kernelsu_files_missing"
	KernelSUReasonNotInstalled = "kernelsu_not_installed"
	KernelSUReasonUnsupported  = "unsupported_guest"
)

var validKernelSUModuleID = regexp.MustCompile(`^[A-Za-z0-9._-]+$`)

// ksuBool decodes ksud module list booleans which may be JSON strings ("true"/"false") or JSON booleans.
type ksuBool bool

func (b *ksuBool) UnmarshalJSON(data []byte) error {
	var rawBool bool
	if err := json.Unmarshal(data, &rawBool); err == nil {
		*b = ksuBool(rawBool)
		return nil
	}
	var rawStr string
	if err := json.Unmarshal(data, &rawStr); err == nil {
		s := strings.ToLower(strings.TrimSpace(rawStr))
		*b = ksuBool(s == "true" || s == "1")
		return nil
	}
	*b = false
	return nil
}

// KernelSUModule is one installed module returned by `ksud module list`.
type KernelSUModule struct {
	ID          string `json:"id"`
	Name        string `json:"name"`
	Version     string `json:"version"`
	VersionCode string `json:"versionCode,omitempty"`
	Author      string `json:"author,omitempty"`
	Description string `json:"description,omitempty"`
	Enabled     bool   `json:"enabled"`
	Update      bool   `json:"update,omitempty"`
	Remove      bool   `json:"remove,omitempty"`
	Metamodule  bool   `json:"metamodule,omitempty"`
}

type rawKSUModule struct {
	ID          string  `json:"id"`
	Name        string  `json:"name"`
	Version     string  `json:"version"`
	VersionCode string  `json:"versionCode"`
	Author      string  `json:"author"`
	Description string  `json:"description"`
	Enabled     ksuBool `json:"enabled"`
	Update      ksuBool `json:"update"`
	Remove      ksuBool `json:"remove"`
	Metamodule  ksuBool `json:"metamodule"`
}

// KernelSUResult is the result of `modavd ksu <i> install|uninstall|status`.
type KernelSUResult struct {
	Index          int              `json:"index"`
	Action         string           `json:"action"`
	State          string           `json:"state"` // installed / absent / partial
	Installed      bool             `json:"installed"`
	Version        string           `json:"version,omitempty"`
	RamdiskPatched bool             `json:"ramdisk_patched"`
	Modules        []KernelSUModule `json:"modules"`
	Restarted      bool             `json:"restarted"`
	Stopped        bool             `json:"stopped"`
	Warnings       []string         `json:"warnings"`
}

// KernelSUModuleInstallResult is the result of `modavd ksu <i> module install`.
type KernelSUModuleInstallResult struct {
	Index     int                          `json:"index"`
	Installed []kernelsu.ModuleArchiveMeta `json:"installed"`
	Modules   []KernelSUModule             `json:"modules"`
	Restarted bool                         `json:"restarted"`
	Stopped   bool                         `json:"stopped"`
	Warnings  []string                     `json:"warnings"`
}

// KernelSUModuleRemoveResult is the result of `modavd ksu <i> module remove`.
type KernelSUModuleRemoveResult struct {
	Index     int              `json:"index"`
	ID        string           `json:"id"`
	Modules   []KernelSUModule `json:"modules"`
	Restarted bool             `json:"restarted"`
	Stopped   bool             `json:"stopped"`
	Warnings  []string         `json:"warnings"`
}

// Hooks for tests (KernelSU operations without an emulator).
var (
	ksuFindQemu = (*Manager).findQemu
	ksuStart    = (*Manager).Start
	ksuStop     = func(m *Manager, ctx context.Context, i int) ([]string, error) {
		sr, err := m.Stop(ctx, i, StopOptions{})
		if err != nil {
			return nil, err
		}
		return sr.Warnings, m.waitQemuGone(ctx, i)
	}
	ksuFilesReady   = func(dir, wantKernel string) error { return components.KernelSUComplete(dir, wantKernel) }
	ksuPatchRamdisk = kernelsu.PatchRamdiskFile
	ksuGuestInstall = (*Manager).runKernelSUGuestInstall
	ksuGuestStatus  = (*Manager).runKernelSUGuestStatus
	ksuGuestPurge   = (*Manager).runKernelSUGuestPurge
	ksuGuestModInst = (*Manager).runKernelSUGuestModuleInstall
	ksuGuestModRem  = (*Manager).runKernelSUGuestModuleRemove
)

func kernelSURamdiskPath(r *root.Root, i int) string {
	return filepath.Join(avd.Dir(r, i), kernelSURamdiskName)
}

func (m *Manager) kernelSULaunchArgs(i int) []string {
	p := kernelSURamdiskPath(m.Root, i)
	fi, err := os.Stat(p)
	if err != nil || !fi.Mode().IsRegular() || fi.Size() <= 0 {
		return nil
	}
	return []string{"-ramdisk", p}
}

func (m *Manager) kernelSUDir() string {
	return filepath.Join(m.Root.RuntimeSDK(), root.KernelSUDir)
}

func (m *Manager) stockRamdiskPath() string {
	return filepath.Join(m.Root.RuntimeSDK(), root.SystemImageDir, "ramdisk.img")
}

func kernelSURecord(meta *jsonord.Obj) bool {
	if meta == nil {
		return false
	}
	b, ok := meta.Get(kernelSUMetaKey).BoolVal()
	return ok && b
}

func (m *Manager) setKernelSUWanted(i int, on bool) error {
	return m.Root.EditInstanceMeta(i, func(meta *jsonord.Obj) error {
		meta.Set(kernelSUMetaKey, jsonord.NewBool(on))
		return nil
	})
}

func (m *Manager) kernelSUReady() error {
	wantKernel := components.ExpectedKernelVersion(m.Root)
	if err := ksuFilesReady(m.kernelSUDir(), wantKernel); err != nil {
		e := errs.Newf(errs.NotReady, "这个根目录还没有齐全的 KernelSU 组件文件（%s）：%v", m.kernelSUDir(), err).
			WithAdvice("先在管理器的「补全组件」里导入 KernelSU 组件文件，或运行 modavd components import-ksu <文件或文件夹>")
		return errs.WithDetail(e, errs.Reason, KernelSUReasonFiles)
	}
	return nil
}

// KernelSUCheck validates preconditions for KernelSU operations without locking or booting.
func (m *Manager) KernelSUCheck(i int, action string) error {
	_, err := m.kernelSUCheck(i, action)
	return err
}

func (m *Manager) kernelSUCheck(i int, action string) (*avd.Instance, error) {
	if err := requireWindows(); err != nil {
		return nil, err
	}
	switch action {
	case "install", "uninstall", "status", "modules", "module-install", "module-remove":
	default:
		return nil, errs.Newf(errs.Usage, "不支持的 KernelSU 操作「%s」", action)
	}
	in, err := m.instance(i)
	if err != nil {
		return nil, err
	}
	if err := m.notCreated(i, "不能操作 KernelSU"); err != nil {
		return nil, err
	}
	if !bridgeGuestSupported(in.Config) {
		return nil, errs.WithDetail(errs.New(errs.Unsupported, "arm64 客体不支持 KernelSU"),
			errs.Reason, KernelSUReasonUnsupported)
	}
	if action == "install" {
		if err := m.kernelSUReady(); err != nil {
			return nil, err
		}
	}
	if action == "module-install" || action == "module-remove" {
		if !kernelSURecord(m.Root.InstanceMeta(i)) && !regularFile(kernelSURamdiskPath(m.Root, i)) {
			e := errs.Newf(errs.NotReady, "实例 %d 还没有启用 KernelSU", i).
				WithAdvice(fmt.Sprintf("先运行 modavd ksu %d install 启用 KernelSU，再导入模块", i))
			return nil, errs.WithDetail(e, errs.Reason, KernelSUReasonNotInstalled)
		}
	}
	return in, nil
}

// KernelSU installs, uninstalls or checks KernelSU on instance i.
func (m *Manager) KernelSU(ctx context.Context, i int, action string, purge bool) (*KernelSUResult, error) {
	if action != "install" && action != "uninstall" && action != "status" {
		return nil, errs.Newf(errs.Usage, "只能是 install、uninstall 或 status，收到「%s」", action)
	}
	if _, err := m.kernelSUCheck(i, action); err != nil {
		return nil, err
	}
	lock, err := m.playStoreLock(i)
	if err != nil {
		return nil, err
	}
	defer lock.Unlock()

	ramdisk := kernelSURamdiskPath(m.Root, i)
	res := &KernelSUResult{
		Index:          i,
		Action:         action,
		RamdiskPatched: regularFile(ramdisk),
		Modules:        []KernelSUModule{},
		Warnings:       []string{},
	}
	p, wasRunning, err := ksuFindQemu(m, i)
	if err != nil {
		return nil, err
	}
	windowed := false
	if wasRunning {
		windowed, _ = qemuWindowed(p)
	}

	if action == "status" {
		if !wasRunning {
			if res.RamdiskPatched || kernelSURecord(m.Root.InstanceMeta(i)) {
				res.State = "installed"
				res.Installed = true
			} else {
				res.State = "absent"
			}
			return res, nil
		}
		ver, mods, serr := ksuGuestStatus(m, ctx, i)
		if serr != nil {
			if res.RamdiskPatched {
				res.State = "partial"
			} else {
				res.State = "absent"
			}
			res.Warnings = append(res.Warnings, errs.As(serr).Message)
			return res, nil
		}
		res.State = "installed"
		res.Installed = true
		res.Version = ver
		res.Modules = mods
		return res, nil
	}

	warn := func(format string, args ...any) {
		msg := fmt.Sprintf(format, args...)
		m.Log.Warnf("%s", msg)
		res.Warnings = append(res.Warnings, msg)
	}
	ours := false
	boot := func(win bool) error {
		sr, err := ksuStart(m, ctx, i, StartOptions{Window: win, bridgeLocked: true})
		ours = errs.CodeOf(err) != errs.Busy
		if err != nil {
			return err
		}
		res.Warnings = append(res.Warnings, sr.Warnings...)
		return nil
	}
	stop := func() error {
		w, err := ksuStop(m, ctx, i)
		res.Warnings = append(res.Warnings, w...)
		return err
	}
	fail := func(err error) (*KernelSUResult, error) {
		if wasRunning || !ours {
			return res, err
		}
		w, serr := ksuStop(m, context.WithoutCancel(ctx), i)
		res.Warnings = append(res.Warnings, w...)
		if serr != nil {
			warn("实例 %d 原来是关着的，没做成后也没能关机：%s", i, errs.As(serr).Error())
			return res, err
		}
		res.Stopped = true
		return res, err
	}

	switch action {
	case "install":
		// Backup existing patched ramdisk (if any) for rollback.
		hadPrev := regularFile(ramdisk)
		backup := ramdisk + ".bak"
		if hadPrev {
			_ = copyFileBytes(ramdisk, backup)
			defer os.Remove(backup)
		}
		rollbackRamdisk := func() {
			if hadPrev {
				_ = os.Rename(backup, ramdisk)
			} else {
				_ = os.Remove(ramdisk)
			}
		}

		// Patch stock ramdisk.img with ksuinit + kernelsu.ko.
		ksuDir := m.kernelSUDir()
		if err := ksuPatchRamdisk(
			m.stockRamdiskPath(),
			filepath.Join(ksuDir, "ksuinit"),
			filepath.Join(ksuDir, "kernelsu.ko"),
			ramdisk,
		); err != nil {
			rollbackRamdisk()
			return nil, errs.Wrap(errs.Internal, err, fmt.Sprintf("实例 %d 生成 KernelSU ramdisk 失败：%v", i, err))
		}
		res.RamdiskPatched = true

		// Stop if currently running so boot 1 loads the patched ramdisk.
		if wasRunning {
			if err := stop(); err != nil {
				rollbackRamdisk()
				return nil, err
			}
			res.Restarted = true
		}

		// Cold boot 1 (headless prep): verify LKM loaded, install ksud + Manager APK + meta-overlayfs.
		if err := boot(false); err != nil {
			rollbackRamdisk()
			return fail(err)
		}
		if err := ksuGuestInstall(m, ctx, i); err != nil {
			rollbackRamdisk()
			return fail(err)
		}

		// Cold reboot (boot 2): activate meta-overlayfs so subsequent module installs work immediately.
		if err := stop(); err != nil {
			return fail(err)
		}
		res.Restarted = true
		if err := boot(windowed); err != nil {
			return fail(err)
		}
		ver, mods, err := ksuGuestStatus(m, ctx, i)
		if err != nil {
			return fail(err)
		}
		if err := m.setKernelSUWanted(i, true); err != nil {
			return fail(err)
		}
		res.State = "installed"
		res.Installed = true
		res.Version = ver
		res.Modules = mods
		if !wasRunning {
			if err := stop(); err != nil {
				return res, err
			}
			res.Stopped = true
		}
		return res, nil

	case "uninstall":
		if purge {
			if !wasRunning {
				if err := boot(false); err != nil {
					return fail(err)
				}
			}
			if err := ksuGuestPurge(m, ctx, i); err != nil {
				warn("清理实例 %d 内部 KernelSU 数据时出错：%s", i, errs.As(err).Message)
			}
		}
		if wasRunning || (purge && ours) {
			if err := stop(); err != nil {
				return fail(err)
			}
			if wasRunning {
				res.Restarted = true
			}
		}
		if err := os.Remove(ramdisk); err != nil && !os.IsNotExist(err) {
			return fail(errs.Wrap(errs.Internal, err, fmt.Sprintf("删不掉实例 %d 的 KernelSU ramdisk：%v", i, err)))
		}
		res.RamdiskPatched = false
		if err := m.setKernelSUWanted(i, false); err != nil {
			return fail(err)
		}
		if wasRunning {
			if err := boot(windowed); err != nil {
				return res, err
			}
		} else if purge && ours {
			res.Stopped = true
		}
		res.State = "absent"
		res.Installed = false
		return res, nil
	}
	return res, nil
}

// KernelSUModules lists installed KernelSU modules on a running instance.
func (m *Manager) KernelSUModules(ctx context.Context, i int) ([]KernelSUModule, error) {
	if _, err := m.kernelSUCheck(i, "modules"); err != nil {
		return nil, err
	}
	lock, err := m.playStoreLock(i)
	if err != nil {
		return nil, err
	}
	defer lock.Unlock()
	_, running, err := ksuFindQemu(m, i)
	if err != nil {
		return nil, err
	}
	if !running {
		return nil, playStoreNotRunning(i)
	}
	_, mods, err := ksuGuestStatus(m, ctx, i)
	if err != nil {
		return nil, err
	}
	return mods, nil
}

// KernelSUInstallModules validates, orders (metamodule -> Zygisk -> LSPosed/other), pushes, and
// installs one or more KernelSU module zip archives in one pass, then optionally cold restarts once.
func (m *Manager) KernelSUInstallModules(ctx context.Context, i int, zipPaths []string, restart bool) (*KernelSUModuleInstallResult, error) {
	if len(zipPaths) == 0 {
		return nil, errs.New(errs.Usage, "请至少给出一个 KernelSU 模块压缩包（.zip）")
	}
	if _, err := m.kernelSUCheck(i, "module-install"); err != nil {
		return nil, err
	}
	metas := make([]kernelsu.ModuleArchiveMeta, 0, len(zipPaths))
	for _, zp := range zipPaths {
		fi, err := os.Stat(zp)
		if err != nil {
			return nil, errs.Newf(errs.NotFound, "找不到模块压缩包 %s", zp)
		}
		if !fi.Mode().IsRegular() {
			return nil, errs.Newf(errs.InvalidArgument, "%s 不是普通文件", zp)
		}
		meta, err := kernelsu.InspectModuleZip(zp)
		if err != nil {
			return nil, errs.Newf(errs.InvalidArgument, "%s 无效：%v", filepath.Base(zp), err)
		}
		metas = append(metas, meta)
	}
	sort.SliceStable(metas, func(a, b int) bool {
		return metas[a].InstallPriority() < metas[b].InstallPriority()
	})

	lock, err := m.playStoreLock(i)
	if err != nil {
		return nil, err
	}
	defer lock.Unlock()

	res := &KernelSUModuleInstallResult{
		Index:     i,
		Installed: metas,
		Modules:   []KernelSUModule{},
		Warnings:  []string{},
	}
	p, wasRunning, err := ksuFindQemu(m, i)
	if err != nil {
		return nil, err
	}
	windowed := false
	if wasRunning {
		windowed, _ = qemuWindowed(p)
	}
	ours := false
	boot := func(win bool) error {
		sr, err := ksuStart(m, ctx, i, StartOptions{Window: win, bridgeLocked: true})
		ours = errs.CodeOf(err) != errs.Busy
		if err != nil {
			return err
		}
		res.Warnings = append(res.Warnings, sr.Warnings...)
		return nil
	}
	stop := func() error {
		w, err := ksuStop(m, ctx, i)
		res.Warnings = append(res.Warnings, w...)
		return err
	}
	fail := func(err error) (*KernelSUModuleInstallResult, error) {
		if wasRunning || !ours {
			return res, err
		}
		w, serr := ksuStop(m, context.WithoutCancel(ctx), i)
		res.Warnings = append(res.Warnings, w...)
		if serr == nil {
			res.Stopped = true
		}
		return res, err
	}

	if !wasRunning {
		if err := boot(false); err != nil {
			return fail(err)
		}
	}
	for _, meta := range metas {
		if err := ksuGuestModInst(m, ctx, i, meta.Path); err != nil {
			return fail(err)
		}
	}
	if restart {
		if err := stop(); err != nil {
			return fail(err)
		}
		res.Restarted = true
		if err := boot(windowed); err != nil {
			return fail(err)
		}
	}
	if _, mods, err := ksuGuestStatus(m, ctx, i); err == nil {
		res.Modules = mods
	}
	if !wasRunning {
		if err := stop(); err != nil {
			return res, err
		}
		res.Stopped = true
	}
	return res, nil
}

// KernelSURemoveModule uninstalls one KernelSU module by its module ID.
func (m *Manager) KernelSURemoveModule(ctx context.Context, i int, id string, restart bool) (*KernelSUModuleRemoveResult, error) {
	id = strings.TrimSpace(id)
	if !validKernelSUModuleID.MatchString(id) {
		return nil, errs.Newf(errs.InvalidArgument, "模块 ID「%s」不合法（只能包含字母、数字、点、下划线和连字符）", id)
	}
	if _, err := m.kernelSUCheck(i, "module-remove"); err != nil {
		return nil, err
	}
	lock, err := m.playStoreLock(i)
	if err != nil {
		return nil, err
	}
	defer lock.Unlock()

	res := &KernelSUModuleRemoveResult{
		Index:    i,
		ID:       id,
		Modules:  []KernelSUModule{},
		Warnings: []string{},
	}
	p, wasRunning, err := ksuFindQemu(m, i)
	if err != nil {
		return nil, err
	}
	windowed := false
	if wasRunning {
		windowed, _ = qemuWindowed(p)
	}
	ours := false
	boot := func(win bool) error {
		sr, err := ksuStart(m, ctx, i, StartOptions{Window: win, bridgeLocked: true})
		ours = errs.CodeOf(err) != errs.Busy
		if err != nil {
			return err
		}
		res.Warnings = append(res.Warnings, sr.Warnings...)
		return nil
	}
	stop := func() error {
		w, err := ksuStop(m, ctx, i)
		res.Warnings = append(res.Warnings, w...)
		return err
	}
	fail := func(err error) (*KernelSUModuleRemoveResult, error) {
		if wasRunning || !ours {
			return res, err
		}
		w, serr := ksuStop(m, context.WithoutCancel(ctx), i)
		res.Warnings = append(res.Warnings, w...)
		if serr == nil {
			res.Stopped = true
		}
		return res, err
	}

	if !wasRunning {
		if err := boot(false); err != nil {
			return fail(err)
		}
	}
	if err := ksuGuestModRem(m, ctx, i, id); err != nil {
		return fail(err)
	}
	if restart {
		if err := stop(); err != nil {
			return fail(err)
		}
		res.Restarted = true
		if err := boot(windowed); err != nil {
			return fail(err)
		}
	}
	if _, mods, err := ksuGuestStatus(m, ctx, i); err == nil {
		res.Modules = mods
	}
	if !wasRunning {
		if err := stop(); err != nil {
			return res, err
		}
		res.Stopped = true
	}
	return res, nil
}

// ---- Guest operations over private ADB -----------------------------------------------------------------------------

func (m *Manager) runKernelSUGuestInstall(ctx context.Context, i int) error {
	serial := m.Root.Ports().Serial(i)
	sh := func(cmd string, timeout time.Duration) adb.Result { return m.shell(ctx, i, cmd, timeout) }
	if res := sh("su 0 rm -rf "+kernelSUGuestTmpDir+" && mkdir -p "+kernelSUGuestTmpDir, 0); res.Code != 0 {
		return errs.Newf(errs.LaunchFailed, "实例 %d 里建不了 %s：%s", i, kernelSUGuestTmpDir, tail(res.Out, 300))
	}
	defer sh("su 0 rm -rf "+kernelSUGuestTmpDir, 0)

	ksuDir := m.kernelSUDir()
	for _, name := range []string{"ksud", "KernelSU.apk", "meta-overlayfs.zip"} {
		local := filepath.Join(ksuDir, name)
		res := m.ADB.Run(ctx, adb.RunOptions{Serial: serial, Timeout: kernelSUPushTimeout, Reregister: true},
			"push", local, kernelSUGuestTmpDir+"/"+name)
		if res.Code != 0 {
			return errs.Newf(errs.LaunchFailed, "实例 %d 推送 %s 失败：%s", i, name, tail(res.Out, 300))
		}
	}

	// Install ksud and initialize /data/adb/ksu/bin/{ksud,resetprop,busybox}.
	initCmd := fmt.Sprintf("su 0 sh -c 'mkdir -p /data/adb && cp %s/ksud /data/adb/ksud && chmod 0755 /data/adb/ksud && /data/adb/ksud install'", kernelSUGuestTmpDir)
	if res := sh(initCmd, kernelSUCmdTimeout); res.Code != 0 {
		return errs.Newf(errs.LaunchFailed, "实例 %d 初始化 ksud 失败：%s", i, tail(res.Out, 300))
	}

	// Verify KernelSU kernel module actually loaded (ksud module list / -V).
	if res := sh("su 0 /data/adb/ksud -V", kernelSUCmdTimeout); res.Code != 0 || strings.TrimSpace(res.Out) == "" {
		return errs.Newf(errs.LaunchFailed, "实例 %d 的 KernelSU 内核模块未加载：%s", i, tail(res.Out, 300))
	}

	// Install KernelSU Manager APK.
	if res := sh(fmt.Sprintf("su 0 pm install -r %s/KernelSU.apk", kernelSUGuestTmpDir), kernelSUCmdTimeout); res.Code != 0 || !strings.Contains(res.Out, "Success") {
		return errs.Newf(errs.LaunchFailed, "实例 %d 安装 KernelSU Manager 失败：%s", i, tail(res.Out, 300))
	}

	// Install meta-overlayfs metamodule (takes effect after cold reboot).
	if res := sh(fmt.Sprintf("su 0 /data/adb/ksud module install %s/meta-overlayfs.zip", kernelSUGuestTmpDir), kernelSUCmdTimeout); res.Code != 0 {
		return errs.Newf(errs.LaunchFailed, "实例 %d 安装 meta-overlayfs 失败：%s", i, tail(res.Out, 300))
	}

	_ = sh("su 0 sync", 0)
	return nil
}

func (m *Manager) runKernelSUGuestStatus(ctx context.Context, i int) (string, []KernelSUModule, error) {
	sh := func(cmd string, timeout time.Duration) adb.Result { return m.shell(ctx, i, cmd, timeout) }
	vRes := sh("su 0 /data/adb/ksud -V", kernelSUCmdTimeout)
	if vRes.Code != 0 || strings.TrimSpace(vRes.Out) == "" {
		return "", nil, errs.Newf(errs.NotReady, "实例 %d 未检测到运行中的 KernelSU：%s", i, tail(vRes.Out, 200))
	}
	version := strings.TrimSpace(vRes.Out)

	lRes := sh("su 0 /data/adb/ksud module list", kernelSUCmdTimeout)
	if lRes.Code != 0 {
		return version, nil, errs.Newf(errs.LaunchFailed, "实例 %d 读取 KernelSU 模块列表失败：%s", i, tail(lRes.Out, 300))
	}
	mods, err := parseKernelSUModuleList(lRes.Out)
	if err != nil {
		return version, nil, errs.Wrap(errs.LaunchFailed, err, fmt.Sprintf("实例 %d 解析 KernelSU 模块列表失败", i))
	}
	return version, mods, nil
}

func (m *Manager) runKernelSUGuestPurge(ctx context.Context, i int) error {
	sh := func(cmd string, timeout time.Duration) adb.Result { return m.shell(ctx, i, cmd, timeout) }
	_ = sh("su 0 pm uninstall "+kernelSUAppPackage, kernelSUCmdTimeout)
	res := sh("su 0 rm -rf /data/adb/ksu /data/adb/modules /data/adb/modules_update /data/adb/ksud && su 0 sync", kernelSUCmdTimeout)
	if res.Code != 0 {
		return errs.Newf(errs.LaunchFailed, "清理 /data/adb 失败：%s", tail(res.Out, 200))
	}
	return nil
}

func (m *Manager) runKernelSUGuestModuleInstall(ctx context.Context, i int, localZip string) error {
	serial := m.Root.Ports().Serial(i)
	sh := func(cmd string, timeout time.Duration) adb.Result { return m.shell(ctx, i, cmd, timeout) }
	if res := sh("su 0 mkdir -p "+kernelSUGuestTmpDir, 0); res.Code != 0 {
		return errs.Newf(errs.LaunchFailed, "实例 %d 里建不了 %s：%s", i, kernelSUGuestTmpDir, tail(res.Out, 300))
	}
	remote := kernelSUGuestTmpDir + "/module.zip"
	defer sh("su 0 rm -f "+remote, 0)

	if res := m.ADB.Run(ctx, adb.RunOptions{Serial: serial, Timeout: kernelSUPushTimeout, Reregister: true},
		"push", localZip, remote); res.Code != 0 {
		return errs.Newf(errs.LaunchFailed, "实例 %d 推送模块 %s 失败：%s", i, filepath.Base(localZip), tail(res.Out, 300))
	}
	if res := sh("su 0 /data/adb/ksud module install "+remote, kernelSUCmdTimeout); res.Code != 0 {
		return errs.Newf(errs.LaunchFailed, "实例 %d 安装模块 %s 失败：%s", i, filepath.Base(localZip), tail(res.Out, 300))
	}
	_ = sh("su 0 sync", 0)
	return nil
}

func (m *Manager) runKernelSUGuestModuleRemove(ctx context.Context, i int, id string) error {
	sh := func(cmd string, timeout time.Duration) adb.Result { return m.shell(ctx, i, cmd, timeout) }
	if res := sh("su 0 /data/adb/ksud module uninstall "+id, kernelSUCmdTimeout); res.Code != 0 {
		return errs.Newf(errs.LaunchFailed, "实例 %d 卸载模块 %s 失败：%s", i, id, tail(res.Out, 300))
	}
	_ = sh("su 0 sync", 0)
	return nil
}

func parseKernelSUModuleList(raw string) ([]KernelSUModule, error) {
	s := strings.TrimSpace(raw)
	if s == "" {
		return []KernelSUModule{}, nil
	}
	// ksud may print warnings before the JSON array; find the JSON array slice.
	start := strings.IndexByte(s, '[')
	end := strings.LastIndexByte(s, ']')
	if start < 0 || end < start {
		return nil, fmt.Errorf("未找到 JSON 模块列表: %s", tail(s, 200))
	}
	var items []rawKSUModule
	if err := json.Unmarshal([]byte(s[start:end+1]), &items); err != nil {
		return nil, err
	}
	out := make([]KernelSUModule, 0, len(items))
	for _, it := range items {
		out = append(out, KernelSUModule{
			ID:          it.ID,
			Name:        it.Name,
			Version:     it.Version,
			VersionCode: it.VersionCode,
			Author:      it.Author,
			Description: it.Description,
			Enabled:     bool(it.Enabled),
			Update:      bool(it.Update),
			Remove:      bool(it.Remove),
			Metamodule:  bool(it.Metamodule),
		})
	}
	slices.SortFunc(out, func(a, b KernelSUModule) int {
		return strings.Compare(a.ID, b.ID)
	})
	return out, nil
}

func copyFileBytes(src, dst string) error {
	data, err := os.ReadFile(src)
	if err != nil {
		return err
	}
	return os.WriteFile(dst, data, 0o644)
}
