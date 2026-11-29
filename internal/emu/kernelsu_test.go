//go:build windows

package emu

import (
	"archive/zip"
	"context"
	"os"
	"path/filepath"
	"slices"
	"testing"

	"modavd/internal/avd"
	"modavd/internal/errs"
	"modavd/internal/host"
	"modavd/internal/kernelsu"
)

type ksuTestHooks struct {
	readyErr   error
	running    bool
	calls      []string
	installed  []string
	removed    []string
	statusMods []KernelSUModule
	statusErr  error
	installErr error
	patchErr   error
}

func (h *ksuTestHooks) install(t *testing.T) {
	t.Helper()
	oFind, oStart, oStop, oReady, oPatch := ksuFindQemu, ksuStart, ksuStop, ksuFilesReady, ksuPatchRamdisk
	oInst, oStat, oPurge, oModInst, oModRem := ksuGuestInstall, ksuGuestStatus, ksuGuestPurge, ksuGuestModInst, ksuGuestModRem
	t.Cleanup(func() {
		ksuFindQemu, ksuStart, ksuStop, ksuFilesReady, ksuPatchRamdisk = oFind, oStart, oStop, oReady, oPatch
		ksuGuestInstall, ksuGuestStatus, ksuGuestPurge, ksuGuestModInst, ksuGuestModRem = oInst, oStat, oPurge, oModInst, oModRem
	})

	ksuFilesReady = func(dir, wantKernel string) error {
		h.calls = append(h.calls, "ready")
		return h.readyErr
	}
	ksuPatchRamdisk = func(stock, ksuinit, ko, out string) error {
		h.calls = append(h.calls, "patch")
		if h.patchErr != nil {
			return h.patchErr
		}
		return os.WriteFile(out, []byte("patched-ramdisk"), 0o644)
	}
	ksuFindQemu = func(*Manager, int) (host.Process, bool, error) {
		if h.running {
			return host.Process{PID: 4242, Name: "qemu-system-x86_64-headless.exe"}, true, nil
		}
		return host.Process{}, false, nil
	}
	ksuStart = func(_ *Manager, _ context.Context, _ int, _ StartOptions) (*StartResult, error) {
		h.calls = append(h.calls, "start")
		return &StartResult{}, nil
	}
	ksuStop = func(_ *Manager, _ context.Context, _ int) ([]string, error) {
		h.calls = append(h.calls, "stop")
		return nil, nil
	}
	ksuGuestInstall = func(_ *Manager, _ context.Context, _ int) error {
		h.calls = append(h.calls, "guest-install")
		return h.installErr
	}
	ksuGuestStatus = func(_ *Manager, _ context.Context, _ int) (string, []KernelSUModule, error) {
		h.calls = append(h.calls, "guest-status")
		if h.statusErr != nil {
			return "", nil, h.statusErr
		}
		return "32680", h.statusMods, nil
	}
	ksuGuestPurge = func(_ *Manager, _ context.Context, _ int) error {
		h.calls = append(h.calls, "guest-purge")
		return nil
	}
	ksuGuestModInst = func(_ *Manager, _ context.Context, _ int, localZip string) error {
		h.calls = append(h.calls, "mod-install:"+filepath.Base(localZip))
		h.installed = append(h.installed, filepath.Base(localZip))
		return nil
	}
	ksuGuestModRem = func(_ *Manager, _ context.Context, _ int, id string) error {
		h.calls = append(h.calls, "mod-remove:"+id)
		h.removed = append(h.removed, id)
		return nil
	}
}

func makeTestModuleZip(t *testing.T, dir, filename, prop string) string {
	t.Helper()
	p := filepath.Join(dir, filename)
	f, err := os.Create(p)
	if err != nil {
		t.Fatal(err)
	}
	zw := zip.NewWriter(f)
	w, err := zw.Create("module.prop")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := w.Write([]byte(prop)); err != nil {
		t.Fatal(err)
	}
	if err := zw.Close(); err != nil {
		t.Fatal(err)
	}
	if err := f.Close(); err != nil {
		t.Fatal(err)
	}
	return p
}

func TestKernelSUInstallUninstallAndLaunchArgs(t *testing.T) {
	m, i := opsTestInstance(t)
	ctx := context.Background()
	h := &ksuTestHooks{
		statusMods: []KernelSUModule{{ID: "meta-overlayfs", Name: "Meta OverlayFS", Version: "1.3.1", Enabled: true}},
	}
	h.install(t)

	// No -ramdisk before install.
	if got := m.kernelSULaunchArgs(i); len(got) != 0 {
		t.Fatalf("expected no launch args before install, got %v", got)
	}

	// Install on offline instance: patches ramdisk, boots 1, guest-install, cold reboots 2, verifies, stops.
	res, err := m.KernelSU(ctx, i, "install", false)
	if err != nil || !res.Installed || !res.RamdiskPatched || !res.Restarted || !res.Stopped {
		t.Fatalf("install failed: %+v %v", res, err)
	}
	wantCalls := []string{"ready", "patch", "start", "guest-install", "stop", "start", "guest-status", "stop"}
	if !slices.Equal(h.calls, wantCalls) {
		t.Fatalf("install calls = %v, want %v", h.calls, wantCalls)
	}

	// Launch args now pass -ramdisk pointing to avd\mas_<i>.avd\modavd-ramdisk.img.
	gotArgs := m.kernelSULaunchArgs(i)
	wantRamdisk := filepath.Join(avd.Dir(m.Root, i), kernelSURamdiskName)
	if !slices.Equal(gotArgs, []string{"-ramdisk", wantRamdisk}) {
		t.Fatalf("launch args = %v, want [-ramdisk %s]", gotArgs, wantRamdisk)
	}

	// InstanceInfo reflects KernelSU: true.
	in, err := m.instance(i)
	if err != nil {
		t.Fatal(err)
	}
	if !m.instanceInfo(ctx, in, nil, nil).KernelSU {
		t.Fatal("InstanceInfo.KernelSU should be true after install")
	}

	// Uninstall removes ramdisk and clears metadata.
	h.calls = nil
	res, err = m.KernelSU(ctx, i, "uninstall", false)
	if err != nil || res.Installed || res.RamdiskPatched {
		t.Fatalf("uninstall failed: %+v %v", res, err)
	}
	if len(m.kernelSULaunchArgs(i)) != 0 {
		t.Fatal("expected no -ramdisk after uninstall")
	}
	if m.instanceInfo(ctx, in, nil, nil).KernelSU {
		t.Fatal("InstanceInfo.KernelSU should be false after uninstall")
	}
}

func TestKernelSUModuleBatchOrderAndRemove(t *testing.T) {
	m, i := opsTestInstance(t)
	ctx := context.Background()
	h := &ksuTestHooks{
		running: true,
		statusMods: []KernelSUModule{
			{ID: "rezygisk", Name: "ReZygisk", Version: "v1.0.0", Enabled: true},
			{ID: "zygisk_vector", Name: "Vector", Version: "v2.2", Enabled: true},
		},
	}
	h.install(t)

	// Mark KernelSU enabled on instance.
	if err := m.setKernelSUWanted(i, true); err != nil {
		t.Fatal(err)
	}

	zdir := t.TempDir()
	vecZip := makeTestModuleZip(t, zdir, "Vector-v2.2.zip", "id=zygisk_vector\nname=Vector\nversion=v2.2\n")
	rezZip := makeTestModuleZip(t, zdir, "ReZygisk-v1.0.0.zip", "id=rezygisk\nname=ReZygisk\nversion=v1.0.0\n")

	// Pass Vector BEFORE ReZygisk: installer must sort ReZygisk first!
	res, err := m.KernelSUInstallModules(ctx, i, []string{vecZip, rezZip}, true)
	if err != nil {
		t.Fatalf("KernelSUInstallModules: %v", err)
	}
	if !res.Restarted || res.Stopped {
		t.Fatalf("unexpected flags: %+v", res)
	}
	if !slices.Equal(h.installed, []string{"ReZygisk-v1.0.0.zip", "Vector-v2.2.zip"}) {
		t.Fatalf("install order = %v, want ReZygisk before Vector", h.installed)
	}

	// Remove invalid module ID is rejected.
	if _, err := m.KernelSURemoveModule(ctx, i, "../bad id", true); errs.CodeOf(err) != errs.InvalidArgument {
		t.Fatalf("expected InvalidArgument, got %v", err)
	}
	rem, err := m.KernelSURemoveModule(ctx, i, "zygisk_vector", true)
	if err != nil || rem.ID != "zygisk_vector" || !slices.Equal(h.removed, []string{"zygisk_vector"}) {
		t.Fatalf("remove failed: %+v %v", rem, err)
	}
}

func TestParseKernelSUModuleList(t *testing.T) {
	raw := `warning: something
[
  {"id": "zygisk_vector", "name": "Vector", "version": "v2.2", "enabled": "true", "update": "false", "remove": "false"},
  {"id": "meta-overlayfs", "name": "Meta OverlayFS", "version": "1.3.1", "enabled": true, "metamodule": "1"}
]`
	mods, err := parseKernelSUModuleList(raw)
	if err != nil {
		t.Fatalf("parseKernelSUModuleList: %v", err)
	}
	if len(mods) != 2 || mods[0].ID != "meta-overlayfs" || !mods[0].Enabled || !mods[0].Metamodule || mods[1].ID != "zygisk_vector" || !mods[1].Enabled {
		t.Fatalf("unexpected modules: %+v", mods)
	}
	var _ = kernelsu.ComponentVersion
}
