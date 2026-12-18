import { useEffect, useRef } from 'react'

/** Something on top of the book list that the back button should close. */
export interface BackLayer {
  open: boolean
  /** May leave the layer open, for example when the user keeps unsaved changes. */
  close: () => void
}

const depthOf = (state: unknown) => (state as { bsDepth?: number } | null)?.bsDepth ?? 0

/**
 * Makes the phone's back button (and the browser's) close what is open instead
 * of leaving the app. `layers` lists what can be open, bottom first.
 *
 * Each open layer has one browser history entry. Opening a layer adds an
 * entry; going back removes one and closes the top layer. Closing a layer on
 * screen steps the history back, so no stale entries pile up. With nothing
 * open there is no extra entry, and back leaves the app as usual. The page
 * address never changes.
 */
export function useBackButton(layers: BackLayer[]) {
  const latest = useRef(layers)
  useEffect(() => {
    latest.current = layers
  })
  // True between asking the browser to step back and the browser doing it.
  const rewinding = useRef(false)
  const depth = layers.filter((layer) => layer.open).length

  useEffect(() => {
    // After a reload the entry may carry an old depth; the app restarts closed.
    history.replaceState({ bsDepth: 0 }, '')

    const onPop = (event: PopStateEvent) => {
      const target = depthOf(event.state)
      const open = latest.current.filter((layer) => layer.open)
      if (rewinding.current) {
        // Our own step back has landed. Something may have opened meanwhile.
        rewinding.current = false
        for (let d = target + 1; d <= open.length; d++) history.pushState({ bsDepth: d }, '')
        return
      }
      // The user went back: close from the top down to the entry's depth.
      for (const layer of open.slice(target).reverse()) layer.close()
      // A layer that refused to close has lost its history entry: give it back,
      // or the next step back would leave the app. If the layer is in fact
      // closing, the effect below steps back over the extra entry.
      setTimeout(() => {
        if (rewinding.current) return
        const stillOpen = latest.current.filter((layer) => layer.open).length
        for (let d = depthOf(history.state) + 1; d <= stillOpen; d++) {
          history.pushState({ bsDepth: d }, '')
        }
      })
      // The user went forward to an entry whose layer is gone: step back again.
      if (target > open.length) {
        rewinding.current = true
        history.go(open.length - target)
      }
    }
    addEventListener('popstate', onPop)
    return () => removeEventListener('popstate', onPop)
  }, [])

  useEffect(() => {
    if (rewinding.current) return
    const at = depthOf(history.state)
    if (depth > at) {
      for (let d = at + 1; d <= depth; d++) history.pushState({ bsDepth: d }, '')
    } else if (depth < at) {
      rewinding.current = true
      history.go(depth - at)
    }
  }, [depth])
}
