//go:build windows

package emu

import (
	"context"
	"os"
	"slices"
	"testing"

	"modavd/internal/errs"
	"modavd/internal/win"
)

func TestDeleteAndStopDuringBridgeBootGap(t *testing.T) {
	const index = 3
	m := New(managerTestRoot(t, index), nil)
	withVar(t, &qemuScan, func([]int) map[int]win.Process { return nil })
	task, err := m.tryInstanceLock(index, bridgeBootLock, "正在启动")
	if err != nil {
		t.Fatal(err)
	}
	defer task.Unlock()

	// There is no qemu in the gap between stopping the old boot and launching the next one.
	boot := &bridgeBoot{m: m, i: index, state: bridgeBootState{Round: newRound(), Restarting: true}}
	boot.publish()
	if targets, err := m.StopTargets(context.Background()); err != nil || !slices.Equal(targets, []int{index}) {
		t.Errorf("stop targets during the restart gap: %v, err=%v", targets, err)
	}
	if _, err := m.Stop(context.Background(), index, StopOptions{}); errs.CodeOf(err) != errs.Busy {
		t.Errorf("stop returned %v during the restart gap, want busy", err)
	}
	ctx := context.WithValue(context.Background(), bridgeBootContextKey{}, boot)
	if res, err := m.Stop(ctx, index, StopOptions{}); err != nil || res.Method != "already_offline" {
		t.Fatalf("internal bridge restart stop: result=%+v err=%v", res, err)
	}
	if _, err := m.Delete(context.Background(), index); errs.CodeOf(err) != errs.Busy {
		t.Fatalf("delete returned %v during the restart gap, want busy", err)
	}
	if _, ok := m.readBridgeBoot(index); !ok {
		t.Fatal("active bridge boot state was lost")
	}

	task.Unlock()
	if targets, err := m.StopTargets(context.Background()); err != nil || len(targets) != 0 {
		t.Errorf("stop targets after the restart lock was released: %v, err=%v", targets, err)
	}
	if _, err := m.Delete(context.Background(), index); err != nil {
		t.Fatalf("delete after the task released its lock: %v", err)
	}
	for _, path := range []string{m.bridgeBootPath(index), m.lockPath(index, bridgeBootLock)} {
		if _, err := os.Stat(path); !os.IsNotExist(err) {
			t.Errorf("stat %s after deletion: got %v, want not exist", path, err)
		}
	}
}

func TestStopDoesNotInterruptBridgeBootWithQemu(t *testing.T) {
	const index = 3
	m := New(managerTestRoot(t, index), nil)
	withVar(t, &qemuScan, func([]int) map[int]win.Process {
		return map[int]win.Process{index: {PID: 4242}}
	})
	fake := &stopFake{adbState: "device", syncOK: true}
	withVar(t, &stopOpsOf, func(*Manager, context.Context, int, win.Process) stopOps {
		return fake.ops()
	})
	task, err := m.tryInstanceLock(index, bridgeBootLock, "正在启动")
	if err != nil {
		t.Fatal(err)
	}
	defer task.Unlock()
	boot := &bridgeBoot{m: m, i: index, state: bridgeBootState{Round: newRound()}}
	boot.restart()

	for _, force := range []bool{false, true} {
		if _, err := m.Stop(context.Background(), index, StopOptions{Force: force}); errs.CodeOf(err) != errs.Busy {
			t.Errorf("external stop with force=%v returned %v, want busy", force, err)
		}
	}
	if len(fake.calls) != 0 {
		t.Errorf("external stop reached the emulator: %v", fake.calls)
	}
	ctx := context.WithValue(context.Background(), bridgeBootContextKey{}, boot)
	if res, err := m.Stop(ctx, index, StopOptions{}); err != nil || res.Method != "graceful" {
		t.Fatalf("internal bridge restart stop: result=%+v err=%v", res, err)
	}
	m.clearBridgeBoot(index)
	task.Unlock()
	fake.onGraceful = func() {
		if !m.lockHeld(index, bridgeBootLock) {
			t.Error("startup can acquire the bridge boot lock before shutdown finishes")
		}
	}
	if res, err := m.Stop(context.Background(), index, StopOptions{}); err != nil || res.Method != "graceful" {
		t.Fatalf("stop after the task released its lock: result=%+v err=%v", res, err)
	}
}
