<script setup>
import { onMounted, onUnmounted, ref, watch } from 'vue'

const props = defineProps({
  squareSize: { type: Number, default: 4 },
  gridGap: { type: Number, default: 6 },
  color: { type: String, default: '#38bdf8' },
  maxOpacity: { type: Number, default: 0.28 },
})

const canvasRef = ref(null)
let timer = null

function draw() {
  const canvas = canvasRef.value
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const rect = canvas.getBoundingClientRect()
  const w = Math.max(1, Math.floor(rect.width))
  const h = Math.max(1, Math.floor(rect.height))
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w
    canvas.height = h
  }
  ctx.clearRect(0, 0, w, h)
  const step = props.squareSize + props.gridGap
  const cols = Math.ceil(w / step)
  const rows = Math.ceil(h / step)
  let seed = 1337 + Math.floor(Date.now() / 600) % 97
  const rand = () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }
  ctx.fillStyle = props.color
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      const alpha = rand() * props.maxOpacity
      if (alpha < 0.03) continue
      ctx.globalAlpha = alpha
      ctx.fillRect(c * step, r * step, props.squareSize, props.squareSize)
    }
  }
  ctx.globalAlpha = 1
}

onMounted(() => {
  draw()
  timer = setInterval(draw, 900)
})

onUnmounted(() => {
  if (timer) clearInterval(timer)
})

watch(() => [props.color, props.maxOpacity], draw)
</script>

<template>
  <canvas ref="canvasRef" class="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" />
</template>
