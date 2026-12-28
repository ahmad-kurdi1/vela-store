let hideTimer = null

export function showToast(message, type = 'success') {
  const toast = document.getElementById('toast')
  const toastMessage = document.getElementById('toastMessage')
  if (!toast || !toastMessage) {
    return
  }
  toastMessage.textContent = message
  toast.classList.toggle('is-error', type === 'error')
  toast.classList.add('show')
  if (hideTimer) {
    window.clearTimeout(hideTimer)
  }
  hideTimer = window.setTimeout(() => {
    toast.classList.remove('show')
    hideTimer = null
  }, 2600)
}
