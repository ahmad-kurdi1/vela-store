import { useEffect, useMemo, useRef, useState } from 'react'
import { uploadProductImage } from '../api/client.js'
import { showToast } from '../utils/toast.js'

const MAX_IMAGE_BYTES = 5 * 1024 * 1024
const IMAGE_MIME_PATTERN = /^image\/[a-z0-9.+-]+$/i
const SAFE_HTTP_IMAGE = /^https?:\/\/[^\s"'<>`]+$/i
const SAFE_LOCAL_IMAGE = /^(?:\.\.?\/|\/)?[A-Za-z0-9_\-./]+\.(?:png|jpe?g|webp|gif|svg)$/i

function isValidImage(value) {
  return SAFE_HTTP_IMAGE.test(value) || SAFE_LOCAL_IMAGE.test(value)
}

function ProductImageField({
  inputId,
  fileInputId,
  previewId,
  value,
  onImageChange,
  t,
  disabled = false,
}) {
  const [selectedFile, setSelectedFile] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')
  const fileInputRef = useRef(null)

  const localPreviewUrl = useMemo(() => (
    selectedFile ? URL.createObjectURL(selectedFile) : ''
  ), [selectedFile])

  useEffect(() => () => {
    if (localPreviewUrl) {
      URL.revokeObjectURL(localPreviewUrl)
    }
  }, [localPreviewUrl])

  const clearFileInput = () => {
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const handleFileChange = (event) => {
    const file = event.target.files && event.target.files[0]
    setUploadError('')
    if (!file) {
      setSelectedFile(null)
      return
    }
    if (!IMAGE_MIME_PATTERN.test(file.type || '')) {
      setSelectedFile(null)
      clearFileInput()
      setUploadError(t('admin.imageTypeInvalid'))
      return
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setSelectedFile(null)
      clearFileInput()
      setUploadError(t('admin.imageTooLarge'))
      return
    }
    setSelectedFile(file)
  }

  const handleUpload = async () => {
    if (!selectedFile || uploading || disabled) {
      return
    }
    setUploading(true)
    setUploadError('')
    try {
      const result = await uploadProductImage(selectedFile)
      onImageChange(result.url)
      setSelectedFile(null)
      clearFileInput()
      showToast(t('admin.imageUploadedToast'))
    } catch (error) {
      const message = error && typeof error.message === 'string' && error.message
        ? error.message
        : t('admin.imageUploadFailed')
      setUploadError(message)
    } finally {
      setUploading(false)
    }
  }

  const trimmedValue = String(value || '').trim()
  let previewState = 'empty'
  let previewText = t('admin.imagePreviewEmpty')
  let previewSource = ''
  if (selectedFile && localPreviewUrl) {
    previewState = 'ready'
    previewText = selectedFile.name || t('admin.imagePreviewLabel')
    previewSource = localPreviewUrl
  } else if (trimmedValue) {
    if (isValidImage(trimmedValue)) {
      previewState = 'ready'
      previewText = trimmedValue
      previewSource = trimmedValue
    } else {
      previewState = 'error'
      previewText = t('admin.imagePreviewInvalid')
    }
  }

  return (
    <div className="admin-field admin-field-wide">
      <label htmlFor={inputId}>{t('admin.imageLabel')}</label>
      <input
        id={inputId}
        name="image"
        type="text"
        maxLength="500"
        placeholder={t('admin.imagePlaceholder')}
        value={value}
        disabled={uploading || disabled}
        onChange={(event) => {
          setUploadError('')
          onImageChange(event.target.value)
        }}
      />
      <div className="admin-upload-row">
        <label className="admin-file-label" htmlFor={fileInputId}>
          {t('admin.imageFileLabel')}
        </label>
        <input
          ref={fileInputRef}
          id={fileInputId}
          name="imageFile"
          className="admin-file-input"
          type="file"
          accept="image/*"
          disabled={uploading || disabled}
          onChange={handleFileChange}
        />
        <button
          className="btn admin-btn-sm admin-btn-outline admin-upload-btn"
          type="button"
          disabled={!selectedFile || uploading || disabled}
          onClick={handleUpload}
        >
          {uploading ? t('admin.uploading') : t('admin.uploadImage')}
        </button>
      </div>
      <p className="admin-hint">{t('admin.imageUploadHint')}</p>
      {uploadError ? (
        <p className="admin-form-error" role="alert" aria-live="polite">{uploadError}</p>
      ) : null}
      <span className="admin-preview-label">{t('admin.imagePreviewLabel')}</span>
      <div
        className="admin-image-preview"
        id={previewId}
        data-state={previewState}
        aria-live="polite"
        aria-busy={uploading}
      >
        {previewState === 'ready' ? (
          <img src={previewSource} alt={t('admin.imagePreviewAlt')} width="64" height="64" />
        ) : null}
        <span className="admin-image-preview-text">
          {uploading ? t('admin.uploading') : previewText}
        </span>
      </div>
    </div>
  )
}

export default ProductImageField
