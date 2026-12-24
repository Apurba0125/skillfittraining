import { useEffect, useRef, useState } from 'react'
import { useFileUrl } from '../files'
import { isUrl, useStore } from '../store'

export const mmss = (n) => `${Math.floor(n / 60)}:${String(Math.floor(n % 60)).padStart(2, '0')}`

// YouTube and Vimeo links play in their own player; other links must lead to a video file
export const hosted = (u) => {
  try {
    const x = new URL(u), h = x.hostname.replace(/^(www|m)\./, '')
    const yt = h === 'youtu.be' ? x.pathname.slice(1) : h === 'youtube.com' || h === 'youtube-nocookie.com' ? x.searchParams.get('v') ?? x.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]+)/)?.[1] : null
    if (yt && /^[\w-]{6,}$/.test(yt)) return { youtube: yt }
    const vm = h === 'vimeo.com' ? x.pathname.match(/^\/(\d+)/)?.[1] : h === 'player.vimeo.com' ? x.pathname.match(/^\/video\/(\d+)/)?.[1] : null
    if (vm) return { vimeo: vm }
  } catch { /* not a link */ }
  return null
}

/* Records which parts of a video were really played and reports them to the server, which decides when the lesson is
   complete. Skipping ahead leaves a gap, and gaps do not count. */
function useWatch({ cid, lesson, on, onDone }) {
  const { act } = useStore()
  const w = useRef({ ranges: [], last: null, at: 0, duration: 0, dirty: false, begun: false }), done = useRef(onDone)
  done.current = onDone
  const send = useRef(null)
  send.current = async (force) => {
    const x = w.current
    if (!on || !(x.dirty || force)) return
    x.dirty = false
    const r = await act.watch(cid, lesson.id, x.ranges, x.duration, x.at)
    if (r.error) x.dirty = true  // sent again with the next report
    if (r.done) done.current?.()
  }
  useEffect(() => {
    if (!on) return
    const i = setInterval(() => send.current(), 10000), hide = () => document.visibilityState === 'hidden' && send.current()
    document.addEventListener('visibilitychange', hide)
    return () => { clearInterval(i); document.removeEventListener('visibilitychange', hide); send.current() }
  }, [on, lesson.id])
  const [track] = useState(() => ({
    // Called often while the video plays
    tick(t, duration) {
      const x = w.current, now = performance.now()
      if (Number.isFinite(duration) && duration > 0) x.duration = duration
      if (!x.begun) { x.begun = true; send.current(true) }  // starts the server's clock
      if (x.last && t > x.last.t && t - x.last.t <= ((now - x.last.now) / 1000) * 2.2 + 0.6) {
        const r = x.ranges[x.ranges.length - 1]
        if (r && Math.abs(r[1] - x.last.t) < 0.01) r[1] = t
        else x.ranges.push([x.last.t, t])
        x.dirty = true
      }
      x.last = { t, now }; x.at = t
    },
    jump() { w.current.last = null },
    stop() { w.current.last = null; send.current() },
  }))
  return track
}

let youtubeApi = null
const loadYoutube = () => (youtubeApi ??= new Promise((ok, no) => {
  if (window.YT?.Player) return ok(window.YT)
  const before = window.onYouTubeIframeAPIReady
  window.onYouTubeIframeAPIReady = () => { before?.(); ok(window.YT) }
  const s = document.createElement('script')
  s.src = 'https://www.youtube.com/iframe_api'
  s.onerror = () => { youtubeApi = null; s.remove(); no(new Error('blocked')) }
  document.head.append(s)
}))

function YouTube({ id, title, track, from, onDuration }) {
  const box = useRef(null), [bad, setBad] = useState('')
  const now = useRef({}); now.current = { track, from, onDuration }
  useEffect(() => {
    let player, timer, gone = false
    const el = document.createElement('div'); box.current.append(el)
    loadYoutube().then((YT) => {
      if (gone) return
      player = new YT.Player(el, { videoId: id, host: 'https://www.youtube-nocookie.com', width: '100%', height: '100%', playerVars: { rel: 0, playsinline: 1, start: Math.floor(now.current.from ?? 0) }, events: {
        onReady: () => { player.getIframe().title = title; now.current.onDuration?.(player.getDuration()) },
        onStateChange: (e) => {
          clearInterval(timer)
          if (e.data === YT.PlayerState.PLAYING) {
            const tick = () => { now.current.track?.tick(player.getCurrentTime(), player.getDuration()); now.current.onDuration?.(player.getDuration()) }
            tick(); timer = setInterval(tick, 500)
          } else if (e.data === YT.PlayerState.ENDED) { now.current.track?.tick(player.getDuration(), player.getDuration()); now.current.track?.stop() }
          else if (e.data === YT.PlayerState.PAUSED) { now.current.track?.tick(player.getCurrentTime(), player.getDuration()); now.current.track?.stop() }
        },
        onError: (e) => setBad([101, 150].includes(e.data) ? 'The owner of this YouTube video does not allow it to play on other websites.' : 'YouTube cannot play this video. It may be private or removed.'),
      } })
    }).catch(() => setBad('YouTube could not be reached. Check your connection, then open the lesson again.'))
    return () => { gone = true; clearInterval(timer); try { player?.destroy() } catch { /* already gone */ } el.remove() }
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps
  return <div className="stage">{bad ? <div className="board"><p role="alert">{bad}</p></div> : <div ref={box} className="yt" />}</div>
}

function Vimeo({ id, title, track, from, onDuration }) {
  const frame = useRef(null), now = useRef({}); now.current = { track, onDuration }
  useEffect(() => {
    const say = (method, value) => frame.current?.contentWindow?.postMessage(JSON.stringify({ method, value }), 'https://player.vimeo.com')
    const hear = (e) => {
      if (e.origin !== 'https://player.vimeo.com' || e.source !== frame.current?.contentWindow) return
      let d; try { d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data } catch { return }
      // Vimeo answers with its older event names
      if (d.event === 'ready') ['timeupdate', 'seeked', 'pause', 'ended'].forEach((x) => say('addEventListener', x))
      else if (d.event === 'timeupdate' || d.event === 'playProgress') { now.current.track?.tick(d.data.seconds, d.data.duration); now.current.onDuration?.(d.data.duration) }
      else if (d.event === 'seeked' || d.event === 'seek') now.current.track?.jump()
      else if (['pause', 'ended', 'finish'].includes(d.event)) now.current.track?.stop()
    }
    window.addEventListener('message', hear)
    return () => window.removeEventListener('message', hear)
  }, [id])
  return <div className="stage"><iframe ref={frame} src={`https://player.vimeo.com/video/${id}?api=1#t=${Math.floor(from ?? 0)}s`} title={title} allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" /></div>
}

function FileVideo({ src, seconds, track, from, onDuration }) {
  const [bad, setBad] = useState(false)
  const length = (v) => (Number.isFinite(v.duration) ? v.duration : seconds)
  return <div className="stage">{bad ? <div className="board"><p role="alert">This video cannot be played in your browser. MP4 (H.264) videos work everywhere.</p></div>
    : <video src={src} controls controlsList="nodownload" playsInline preload="metadata" onError={() => setBad(true)}
      onLoadedMetadata={(e) => { const v = e.currentTarget; if (Number.isFinite(v.duration)) onDuration?.(v.duration); if (from > 5 && from < (length(v) ?? 0) - 10) v.currentTime = from }}
      onTimeUpdate={(e) => { const v = e.currentTarget; if (!v.seeking) track?.tick(v.currentTime, length(v)) }}
      onSeeking={() => track?.jump()} onPause={() => track?.stop()} onEnded={() => track?.stop()} />}</div>
}

// Plays a lesson's video, wherever it is kept. `track` records what is watched; `from` is where to continue.
export function Player({ lesson, track, from, onDuration, children }) {
  const up = useFileUrl(lesson.videoFile), host = hosted(lesson.video), p = { track, from, onDuration }
  if (up.url) return <FileVideo src={up.url} seconds={lesson.videoSeconds} {...p} />
  if (host?.youtube) return <YouTube id={host.youtube} title={lesson.title} {...p} />
  if (host?.vimeo) return <Vimeo id={host.vimeo} title={lesson.title} {...p} />
  if (isUrl(lesson.video)) return <FileVideo src={lesson.video} seconds={lesson.videoSeconds} {...p} />
  return <div className="stage"><div className="board"><h2>{lesson.title}</h2>{children}</div></div>
}

// The student's player. Give it the lesson's id as its key, so that every lesson keeps its own record.
export function WatchedPlayer({ cid, on, onDone, ...p }) {
  const track = useWatch({ cid, lesson: p.lesson, on, onDone })
  return <Player {...p} track={on ? track : null} />
}
