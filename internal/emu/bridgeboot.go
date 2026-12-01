package emu

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"

	"modavd/internal/root"
)

const bridgeBootLock = "bridge-boot"

// The boot task's own stop calls share its context; an independent stop does not.
type bridgeBootContextKey struct{}

type bridgeBootState struct {
	Round      string `json:"round"`
	Step       string `json:"step"`
	Done       int    `json:"done"`
	Restarting bool   `json:"restarting"`
}

type bridgeBoot struct {
	m       *Manager
	i       int
	state   bridgeBootState
	forward func(Progress)
	overlay *overlayHandle
}

func (m *Manager) bridgeBootPath(i int) string {
	return filepath.Join(m.Root.AvdHome(), "."+root.AvdName(i)+".bridge-boot.json")
}

func (m *Manager) readBridgeBoot(i int) (bridgeBootState, bool) {
	var state bridgeBootState
	data, err := os.ReadFile(m.bridgeBootPath(i))
	if err != nil || json.Unmarshal(data, &state) != nil || state.Round == "" {
		return bridgeBootState{}, false
	}
	return state, m.lockHeld(i, bridgeBootLock)
}

func (b *bridgeBoot) publish() {
	data, err := json.Marshal(b.state)
	if err == nil {
		err = writeFileReplace(b.m.bridgeBootPath(b.i), data, b.state.Round)
	}
	if err != nil {
		b.m.Log.Debugf("实例 %d 记不下执行桥开机进度: %v", b.i, err)
	}
}

func (b *bridgeBoot) progress(p Progress) {
	base, span := 0, 550
	if b.state.Restarting {
		base, span = 650, 349
	}
	done := base + span*p.Percent()/100
	if p.Step == "done" {
		p.Step = "tune"
		p.Message = "正在完成开机设置"
	}
	if b.state.Restarting && (p.Step == "launch" || p.Step == "boot") {
		p.Step = "bridge-restart"
	}
	// Bridge reports its own phase independently of the per-boot progress reporter.
	if p.Step == "bridge" {
		done = 600
	}
	b.emit(p.Step, p.Message, done)
}

func (b *bridgeBoot) restart() {
	if b == nil {
		return
	}
	b.state.Restarting = true
	b.emit("bridge-restart", "正在为执行桥重新开机…", 650)
}

func (b *bridgeBoot) emit(step, message string, done int) {
	b.state.Step = step
	b.state.Done = max(b.state.Done, done)
	b.publish()
	if b.forward != nil {
		b.forward(Progress{Step: step, Message: message, Done: b.state.Done, Total: progressTotal})
	}
}

func (m *Manager) clearBridgeBoot(i int) {
	if err := os.Remove(m.bridgeBootPath(i)); err != nil && !os.IsNotExist(err) {
		m.Log.Debugf("实例 %d 删不掉执行桥开机进度: %v", i, err)
	}
}

func (b *bridgeBoot) finish(res *StartResult, err error) {
	b.m.clearBridgeBoot(b.i)
	defer b.overlay.release()
	if err == nil && res != nil {
		b.overlay.confirm(overlayConfirmWait)
		if b.forward != nil {
			b.forward(Progress{Step: "done", Message: fmt.Sprintf("实例 %d 已就绪（共 %.1f 秒）", b.i, res.TotalSeconds), Done: progressTotal, Total: progressTotal})
		}
	}
}
