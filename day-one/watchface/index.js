import { createWidget, widget, align, text_style, prop } from '@zos/ui'
import { Time, Step, HeartRate, Battery, Weather } from '@zos/sensor'
import { localStorage } from '@zos/storage'
import { getScene, SCENE_AOD } from '@zos/settings'

const WHITE = 0xffffff
const GRAY = 0x8e95a0
const DARK_GRAY = 0x262b33
const AOD_DIM = 0x666666
const RED_ALERT = 0xe63946

const CUSTOM_FONT = 'fonts/dayone.ttf'
const THEME_STORAGE_KEY = 'day_one_theme_index'
const TOP_MODE_STORAGE_KEY = 'day_one_top_mode_index'

// 3 Refined Rugged Palettes
const THEMES = [
  { name: 'TITANIUM ICE', primary: 0xe2e8f0, secondary: 0x38bdf8, aodTime: 0xcbd5e1, aodDate: 0x38bdf8 },
  { name: 'STEALTH ORANGE', primary: 0xff6b2b, secondary: 0x94a3b8, aodTime: 0xcbd5e1, aodDate: 0xff6b2b },
  { name: 'DESERT BRONZE', primary: 0xd4a373, secondary: 0xa3b18a, aodTime: 0xd4a373, aodDate: 0xa3b18a }
]

const DAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']

function pad2(num) {
  return num < 10 ? `0${num}` : `${num}`
}

function format12Hour(hour, minute) {
  const period = hour >= 12 ? 'PM' : 'AM'
  const h12 = hour % 12 === 0 ? 12 : hour % 12
  return `${pad2(h12)}:${pad2(minute)} ${period}`
}

function loadSavedIndex(key, maxLen) {
  try {
    const saved = localStorage.getItem(key)
    const parsed = parseInt(saved, 10)
    if (!isNaN(parsed) && parsed >= 0 && parsed < maxLen) {
      return parsed
    }
  } catch (e) {}
  return 0
}

function saveIndex(key, index) {
  try {
    localStorage.setItem(key, String(index))
  } catch (e) {}
}

function getYearProgress(year, month, day) {
  try {
    const start = Date.UTC(year, 0, 1)
    const end = Date.UTC(year + 1, 0, 1)
    const now = Date.UTC(year, month - 1, day)
    const pct = ((now - start) / (end - start)) * 100
    return Math.min(100, Math.max(0, pct)).toFixed(1)
  } catch (e) {
    return '0.0'
  }
}

WatchFace({
  onInit() {
    this.timer = null
    this.themeIndex = loadSavedIndex(THEME_STORAGE_KEY, THEMES.length)
    this.topModeIndex = loadSavedIndex(TOP_MODE_STORAGE_KEY, 3)
  },

  build() {
    try {
      const timeSensor = new Time()
      let isAod = false
      try {
        isAod = getScene() === SCENE_AOD
      } catch (e) {}

      // ==========================================
      // 1. ALWAYS-ON DISPLAY (AOD) MODE ONLY
      // ==========================================
      if (isAod) {
        const activeTheme = THEMES[this.themeIndex] || THEMES[0]

        createWidget(widget.FILL_RECT, {
          x: 0, y: 0, w: 480, h: 480,
          color: 0x000000
        })

        const aodDateText = createWidget(widget.TEXT, {
          x: 90, y: 150, w: 300, h: 30,
          color: activeTheme.aodDate, text_size: 22,
          align_h: align.CENTER_H, align_v: align.CENTER_V,
          text: 'TUE 01 DEC'
        })

        const aodTimeText = createWidget(widget.TEXT, {
          x: 40, y: 195, w: 400, h: 90,
          color: activeTheme.aodTime, text_size: 76,
          font: CUSTOM_FONT,
          align_h: align.CENTER_H, align_v: align.CENTER_V,
          text: '12:00 AM'
        })

        const updateAod = () => {
          try {
            const month = timeSensor.getMonth()
            const day = timeSensor.getDate()
            const weekday = timeSensor.getDay()
            const hour = timeSensor.getHours()
            const minute = timeSensor.getMinutes()

            const dayName = DAYS[weekday % 7] || 'DAY'
            const monthName = MONTHS[month - 1] || 'MON'
            aodDateText.setProperty(prop.TEXT, `${dayName} ${pad2(day)} ${monthName}`)
            aodTimeText.setProperty(prop.TEXT, format12Hour(hour, minute))
          } catch (e) {}
        }

        updateAod()
        try {
          if (typeof timeSensor.onPerMinute === 'function') {
            timeSensor.onPerMinute(() => updateAod())
          }
        } catch (e) {}
        return
      }

      // ==========================================
      // 2. NORMAL (ACTIVE) MODE ONLY
      // ==========================================
      let stepSensor = null
      let hrSensor = null
      let batterySensor = null
      let weatherSensor = null

      try { stepSensor = new Step() } catch (e) {}
      try { hrSensor = new HeartRate() } catch (e) {}
      try { batterySensor = new Battery() } catch (e) {}
      try { weatherSensor = new Weather() } catch (e) {}

      const activeTheme = THEMES[this.themeIndex]

      createWidget(widget.FILL_RECT, {
        x: 0, y: 0, w: 480, h: 480,
        color: 0x000000
      })

      try {
        const canvas = createWidget(widget.CANVAS, {
          x: 0, y: 0, w: 480, h: 480
        })

        if (canvas && typeof canvas.drawLine === 'function') {
          const cx = 240
          const cy = 240
          for (let i = 0; i < 60; i++) {
            const angle = (i * 6 - 90) * (Math.PI / 180)
            const isCardinal = i % 15 === 0
            const isMajor = i % 5 === 0
            const rOuter = 230
            const rInner = isCardinal ? 212 : isMajor ? 218 : 222

            canvas.drawLine({
              x1: Math.round(cx + rInner * Math.cos(angle)),
              y1: Math.round(cy + rInner * Math.sin(angle)),
              x2: Math.round(cx + rOuter * Math.cos(angle)),
              y2: Math.round(cy + rOuter * Math.sin(angle)),
              color: isCardinal ? 0x6b7280 : DARK_GRAY,
              line_width: isCardinal ? 3 : 2
            })
          }
        }
      } catch (e) {}

      const progressArc = createWidget(widget.ARC, {
        x: 12, y: 12, w: 456, h: 456,
        start_angle: -90,
        end_angle: -89,
        color: activeTheme.primary,
        line_width: 8
      })

      const dateText = createWidget(widget.TEXT, {
        x: 110, y: 62, w: 260, h: 26,
        color: WHITE, text_size: 20,
        align_h: align.CENTER_H, align_v: align.CENTER_V,
        text: 'TUE 01 DEC'
      })

      const topMetricButton = createWidget(widget.BUTTON, {
        x: 90, y: 90, w: 300, h: 30,
        radius: 15,
        normal_color: 0x000000,
        press_color: 0x1a1f29,
        color: activeTheme.secondary,
        text_size: 18,
        text: '0.0% OF DAY GONE',
        click_func: () => {
          this.topModeIndex = (this.topModeIndex + 1) % 3
          saveIndex(TOP_MODE_STORAGE_KEY, this.topModeIndex)
          updateAll()
        }
      })

      const countdownText = createWidget(widget.TEXT, {
        x: 20, y: 122, w: 440, h: 116,
        color: activeTheme.primary,
        text_size: 112,
        font: CUSTOM_FONT,
        align_h: align.CENTER_H, align_v: align.CENTER_V,
        text_style: text_style.NONE,
        text: '86400'
      })

      const themeButton = createWidget(widget.BUTTON, {
        x: 105, y: 238, w: 270, h: 32,
        radius: 16,
        normal_color: 0x151921,
        press_color: 0x262d3d,
        color: GRAY,
        text_size: 16,
        text: `${activeTheme.name} • TAP`,
        click_func: () => {
          this.themeIndex = (this.themeIndex + 1) % THEMES.length
          saveIndex(THEME_STORAGE_KEY, this.themeIndex)
          applyTheme()
          updateAll()
        }
      })

      createWidget(widget.FILL_RECT, {
        x: 80, y: 280, w: 320, h: 1,
        color: DARK_GRAY
      })

      createWidget(widget.TEXT, {
        x: 60, y: 288, w: 120, h: 20,
        color: GRAY, text_size: 14, align_h: align.CENTER_H, text: 'STEPS'
      })
      createWidget(widget.TEXT, {
        x: 180, y: 288, w: 120, h: 20,
        color: GRAY, text_size: 14, align_h: align.CENTER_H, text: 'BPM'
      })
      createWidget(widget.TEXT, {
        x: 300, y: 288, w: 120, h: 20,
        color: GRAY, text_size: 14, align_h: align.CENTER_H, text: 'BATT'
      })

      const stepsText = createWidget(widget.TEXT, {
        x: 60, y: 310, w: 120, h: 30,
        color: WHITE, text_size: 24, align_h: align.CENTER_H, text: '0'
      })
      const hrText = createWidget(widget.TEXT, {
        x: 180, y: 310, w: 120, h: 30,
        color: activeTheme.secondary, text_size: 24, align_h: align.CENTER_H, text: '--'
      })
      const battText = createWidget(widget.TEXT, {
        x: 300, y: 310, w: 120, h: 30,
        color: WHITE, text_size: 24, align_h: align.CENTER_H, text: '--%'
      })

      createWidget(widget.FILL_RECT, {
        x: 110, y: 348, w: 260, h: 1,
        color: DARK_GRAY
      })

      const timeText = createWidget(widget.TEXT, {
        x: 80, y: 356, w: 320, h: 56,
        color: WHITE, text_size: 46,
        font: CUSTOM_FONT,
        align_h: align.CENTER_H, align_v: align.CENTER_V,
        text: '12:00 AM'
      })

      const getNextSunLabel = (nowMin) => {
        try {
          if (weatherSensor) {
            const forecast = weatherSensor.getForecast()
            const todaySun = forecast && forecast.tideData && forecast.tideData.data && forecast.tideData.data[0]
            if (todaySun && todaySun.sunrise && todaySun.sunset) {
              const srMin = todaySun.sunrise.hour * 60 + todaySun.sunrise.minute
              const ssMin = todaySun.sunset.hour * 60 + todaySun.sunset.minute
              if (nowMin < srMin) {
                return `SUNRISE ${format12Hour(todaySun.sunrise.hour, todaySun.sunrise.minute)}`
              }
              if (nowMin < ssMin) {
                return `SUNSET ${format12Hour(todaySun.sunset.hour, todaySun.sunset.minute)}`
              }
              return `SUNRISE ${format12Hour(todaySun.sunrise.hour, todaySun.sunrise.minute)}`
            }
          }
        } catch (e) {}
        return 'SUN DATA SYNCING'
      }

      const applyTheme = (isFinalHour = false) => {
        const theme = THEMES[this.themeIndex]
        const mainColor = isFinalHour ? RED_ALERT : theme.primary
        progressArc.setProperty(prop.COLOR, mainColor)
        countdownText.setProperty(prop.COLOR, mainColor)
        topMetricButton.setProperty(prop.COLOR, theme.secondary)
        hrText.setProperty(prop.COLOR, theme.secondary)
        themeButton.setProperty(prop.TEXT, isFinalHour ? 'FINAL HOUR • TAP' : `${theme.name} • TAP`)
      }

      const updateAll = () => {
        try {
          const year = timeSensor.getFullYear()
          const month = timeSensor.getMonth()
          const day = timeSensor.getDate()
          const weekday = timeSensor.getDay()
          const hour = timeSensor.getHours()
          const minute = timeSensor.getMinutes()
          const second = timeSensor.getSeconds()

          const elapsed = hour * 3600 + minute * 60 + second
          const remaining = 86400 - elapsed
          const isFinalHour = remaining <= 3600

          countdownText.setProperty(prop.TEXT, `${remaining}`)
          applyTheme(isFinalHour)

          if (this.topModeIndex === 0) {
            const pct = ((elapsed / 86400) * 100).toFixed(1)
            topMetricButton.setProperty(prop.TEXT, `${pct}% OF DAY GONE`)
          } else if (this.topModeIndex === 1) {
            topMetricButton.setProperty(prop.TEXT, `${getYearProgress(year, month, day)}% OF ${year}`)
          } else {
            topMetricButton.setProperty(prop.TEXT, getNextSunLabel(hour * 60 + minute))
          }

          const progressDeg = Math.max(2, Math.round((elapsed / 86400) * 360))
          progressArc.setProperty(prop.END_ANGLE, -90 + progressDeg)

          const dayName = DAYS[weekday % 7] || 'DAY'
          const monthName = MONTHS[month - 1] || 'MON'
          dateText.setProperty(prop.TEXT, `${dayName} ${pad2(day)} ${monthName}`)
          timeText.setProperty(prop.TEXT, format12Hour(hour, minute))

          let steps = 0
          try { if (stepSensor) steps = stepSensor.getCurrent() || 0 } catch (e) {}
          stepsText.setProperty(prop.TEXT, `${steps}`)

          let hr = '--'
          try { if (hrSensor) hr = hrSensor.getCurrent() || hrSensor.getLast() || '--' } catch (e) {}
          hrText.setProperty(prop.TEXT, `${hr}`)

          let batt = '--'
          try {
            if (batterySensor) {
              batt = batterySensor.getCurrent()
              battText.setProperty(prop.COLOR, batt <= 20 ? RED_ALERT : WHITE)
            }
          } catch (e) {}
          battText.setProperty(prop.TEXT, `${batt}%`)
        } catch (e) {}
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

      createWidget(widget.WIDGET_DELEGATE, {
        resume_call: () => startTimer(),
        pause_call: () => stopTimer()
      })

      startTimer()
    } catch (err) {
      createWidget(widget.TEXT, {
        x: 40, y: 120, w: 400, h: 240,
        color: 0xff4444, text_size: 22,
        align_h: align.CENTER_H, align_v: align.CENTER_V,
        text_style: text_style.WRAP,
        text: `ERR: ${err && err.message ? err.message : String(err)}`
      })
    }
  },

  onDestroy() {
    if (this.timer) {
      clearInterval(this.timer)
      this.timer = null
    }
  }
})