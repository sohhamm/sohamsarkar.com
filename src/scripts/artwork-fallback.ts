// Leave the local monogram or waveform visible if a remote image fails.
// Capture lazy image errors once, including after an Astro navigation.
document.addEventListener(
  'error',
  event => {
    const image = event.target
    if (image instanceof HTMLImageElement && image.hasAttribute('data-artwork')) image.remove()
  },
  true,
)

// Some above-the-fold images finish before this module loads.
document.addEventListener('astro:page-load', () => {
  for (const image of document.querySelectorAll<HTMLImageElement>('img[data-artwork]')) {
    if (image.complete && !image.naturalWidth) image.remove()
  }
})
