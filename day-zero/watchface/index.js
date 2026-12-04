import { createWidget, widget, align, text_style, prop } from '@zos/ui'
import { Time, Weather } from '@zos/sensor'

const AMBER = 0xf5b841
const WHITE = 0xffffff
const GRAY = 0x9e9e9e
const DARK_GRAY = 0x383838

const CUSTOM_FONT = 'fonts/dayone.ttf'

function pad2(num) {
  return num < 10 ? `0${num}` : `${num}`
}

function format12Hour(hour, minute) {
  const period = hour >= 12 ? 'PM' : 'AM'
  const h12 = hour % 12 === 0 ? 12 : hour % 12
  return {
    timeStr: `${pad2(h12)}:${pad2(minute)}`,
    period
  }
}

WatchFace({
  onInit() {
    this.timer = null
  },

  build() {
    const timeSensor = new Time()
    const weatherSensor = new Weather()

    // 1. Pure black AMOLED background
    createWidget(widget.FILL_RECT, {
      x: 0,
      y: 0,
      w: 480,
      h: 480,
      color: 0x000000
    })

    // 2. Static Canvas: Perimeter tick ring + minimal amber sunrise icon
    const canvas = createWidget(widget.CANVAS, {
      x: 0,
      y: 0,
      w: 480,
      h: 480
    })

    // Draw 60 perimeter ticks
    const cx = 240
    const cy = 240
    for (let i = 0; i < 60; i++) {
      const angle = (i * 6 - 90) * (Math.PI / 180)
      const isCardinal = i % 15 === 0
      const isMajor = i % 5 === 0
      const rOuter = 228
      const rInner = isCardinal ? 210 : isMajor ? 216 : 220

      canvas.drawLine({
        x1: Math.round(cx + rInner * Math.cos(angle)),
        y1: Math.round(cy + rInner * Math.sin(angle)),
        x2: Math.round(cx + rOuter * Math.cos(angle)),
        y2: Math.round(cy + rOuter * Math.sin(angle)),
        color: isCardinal ? 0x777777 : DARK_GRAY,
        line_width: isCardinal ? 3 : 2
      })
    }

    // Draw minimal amber sunrise icon at top center
    canvas.drawLine({ x1: 218, y1: 88, x2: 262, y2: 88, color: AMBER, line_width: 3 })
    canvas.drawArc({ x: 229, y: 76, w: 22, h: 22, start_angle: 180, end_angle: 360, color: AMBER, line_width: 3 })
    // Sun rays
    canvas.drawLine({ x1: 240, y1: 62, x2: 240, y2: 70, color: AMBER, line_width: 3 })
    canvas.drawLine({ x1: 222, y1: 70, x2: 227, y2: 75, color: AMBER, line_width: 3 })
    canvas.drawLine({ x1: 258, y1: 70, x2: 253, y2: 75, color: AMBER, line_width: 3 })

    // 3. Circular Day Progress Arc (Amber)
    const progressArc = createWidget(widget.ARC, {
      x: 14,
      y: 14,
      w: 452,
      h: 452,
      start_angle: -90,
      end_angle: -89,
      color: AMBER,
      line_width: 10
    })

    // 4. Sunrise Label & Time
    createWidget(widget.TEXT, {
      x: 140,
      y: 98,
      w: 200,
      h: 26,
      color: GRAY,
      text_size: 18,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text: 'SUNRISE'
    })

    const sunriseText = createWidget(widget.TEXT, {
      x: 140,
      y: 124,
      w: 200,
      h: 32,
      color: WHITE,
      text_size: 24,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text: '--:-- --'
    })

    // 5. Huge Amber Countdown (Custom Condensed Font)
    const countdownText = createWidget(widget.TEXT, {
      x: 20,
      y: 158,
      w: 440,
      h: 124,
      color: AMBER,
      text_size: 118,
      font: CUSTOM_FONT,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.NONE,
      text: '86400'
    })

    createWidget(widget.TEXT, {
      x: 60,
      y: 282,
      w: 360,
      h: 28,
      color: GRAY,
      text_size: 20,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text: 'SECONDS LEFT TODAY'
    })

    // Thin horizontal divider
    createWidget(widget.FILL_RECT, {
      x: 110,
      y: 318,
      w: 260,
      h: 1,
      color: DARK_GRAY
    })

    // 6. Current Local Time (12-hour + AM/PM with Custom Condensed Font)
    const timeText = createWidget(widget.TEXT, {
      x: 90,
      y: 326,
      w: 300,
      h: 68,
      color: WHITE,
      text_size: 62,
      font: CUSTOM_FONT,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text: '12:00'
    })

    const periodText = createWidget(widget.TEXT, {
      x: 190,
      y: 394,
      w: 100,
      h: 28,
      color: GRAY,
      text_size: 22,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text: 'AM'
    })

    // Update function
    const updateAll = () => {
      const hour = timeSensor.getHours()
      const minute = timeSensor.getMinutes()
      const second = timeSensor.getSeconds()

      // Countdown until midnight
      const elapsed = hour * 3600 + minute * 60 + second
      const remaining = 86400 - elapsed
      countdownText.setProperty(prop.TEXT, `${remaining}`)

      // Day progress arc (-90 deg is 12 o'clock)
      const progressDeg = Math.max(1, Math.round((elapsed / 86400) * 360))
      progressArc.setProperty(prop.END_ANGLE, -90 + progressDeg)

      // 12-hour clock
      const { timeStr, period } = format12Hour(hour, minute)
      timeText.setProperty(prop.TEXT, timeStr)
      periodText.setProperty(prop.TEXT, period)

      // Sunrise time from watch weather data
      try {
        const forecast = weatherSensor.getForecast()
        const todaySun = forecast && forecast.tideData && forecast.tideData.data && forecast.tideData.data[0]
        if (todaySun && todaySun.sunrise) {
          const sr = format12Hour(todaySun.sunrise.hour, todaySun.sunrise.minute)
          sunriseText.setProperty(prop.TEXT, `${sr.timeStr} ${sr.period}`)
        }
      } catch (e) {
        // Keeps fallback text if weather hasn't synced yet
      }
    }

    const startTimer = () => {
      updateAll()
      if (!this.timer) {
        this.timer = setInterval(updateAll, 1000)
      }
    }

    const stopTimer = () => {
      if (this.timer) {
        clearInterval(this.timer)
        this.timer = null
      }
    }

    // Battery-conscious lifecycle: only tick while screen is awake
    createWidget(widget.WIDGET_DELEGATE, {
      resume_call: () => startTimer(),
      pause_call: () => stopTimer()
    })

    startTimer()
  },

  onDestroy() {
    if (this.timer) {
      clearInterval(this.timer)
      this.timer = null
    }
  }
})