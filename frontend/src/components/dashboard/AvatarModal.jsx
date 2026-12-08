import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Loader2,
  RotateCcw,
  Save,
  Trash2,
  Upload,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  saveUserProfileAsync,
  uploadUserAvatarBlob,
} from '../../services/authApi';
import {
  DEFAULT_AVATAR_PRESETS,
  DEFAULT_FALLBACK_AVATAR,
} from '../../utils/avatarUtils';

const CROP_SIZE = 224;
const EXPORT_SIZE = 256;
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

function isSupportedImageFile(file) {
  if (!file) return false;
  if (ALLOWED_MIME_TYPES.has((file.type || '').toLowerCase())) return true;
  return /\.(jpg|jpeg|png|webp)$/i.test(file.name || '');
}

function exportCroppedCircleBlob(imgEl, { zoom, offsetX, offsetY, baseScale, mimeType }) {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas');
    canvas.width = EXPORT_SIZE;
    canvas.height = EXPORT_SIZE;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      reject(new Error('Canvas context unavailable for image cropping.'));
      return;
    }

    const ratio = EXPORT_SIZE / CROP_SIZE;
    const drawW = imgEl.naturalWidth * baseScale * zoom * ratio;
    const drawH = imgEl.naturalHeight * baseScale * zoom * ratio;
    const drawX = EXPORT_SIZE / 2 + offsetX * ratio - drawW / 2;
    const drawY = EXPORT_SIZE / 2 + offsetY * ratio - drawH / 2;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, EXPORT_SIZE, EXPORT_SIZE);
    ctx.save();
    ctx.beginPath();
    ctx.arc(EXPORT_SIZE / 2, EXPORT_SIZE / 2, EXPORT_SIZE / 2, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(imgEl, drawX, drawY, drawW, drawH);
    ctx.restore();

    const targetType =
      mimeType === 'image/png' || mimeType === 'image/webp'
        ? mimeType
        : 'image/jpeg';

    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Unable to export cropped profile image.'));
          return;
        }
        resolve({ blob, mimeType: targetType });
      },
      targetType,
      0.92
    );
  });
}

export default function AvatarModal({ open, user, onClose, onSaved }) {
  const fileInputRef = useRef(null);
  const cropImgRef = useRef(null);
  const dragRef = useRef(null);

  const [mode, setMode] = useState('preset'); // 'crop' | 'preset'
  const [selectedPresetUrl, setSelectedPresetUrl] = useState(
    user?.avatar_url || DEFAULT_FALLBACK_AVATAR
  );

  const [uploadedSrc, setUploadedSrc] = useState('');
  const [uploadedMime, setUploadedMime] = useState('image/jpeg');
  const [naturalSize, setNaturalSize] = useState({ width: 0, height: 0 });
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setMode('preset');
    setSelectedPresetUrl(user?.avatar_url || DEFAULT_FALLBACK_AVATAR);
    setUploadedSrc('');
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setError('');
    setSaving(false);
  }, [open, user]);

  useEffect(() => {
    return () => {
      if (uploadedSrc && uploadedSrc.startsWith('blob:')) {
        URL.revokeObjectURL(uploadedSrc);
      }
    };
  }, [uploadedSrc]);

  if (!open) return null;

  const baseScale =
    naturalSize.width && naturalSize.height
      ? Math.max(CROP_SIZE / naturalSize.width, CROP_SIZE / naturalSize.height)
      : 1;

  const renderedWidth = naturalSize.width * baseScale * zoom;
  const renderedHeight = naturalSize.height * baseScale * zoom;

  const clampOffset = (x, y, nextZoom = zoom) => {
    if (!naturalSize.width || !naturalSize.height) return { x: 0, y: 0 };
    const rW = naturalSize.width * baseScale * nextZoom;
    const rH = naturalSize.height * baseScale * nextZoom;
    const maxX = Math.max(0, (rW - CROP_SIZE) / 2);
    const maxY = Math.max(0, (rH - CROP_SIZE) / 2);
    return {
      x: Math.max(-maxX, Math.min(maxX, x)),
      y: Math.max(-maxY, Math.min(maxY, y)),
    };
  };

  const handleFilePicked = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setError('');

    if (!isSupportedImageFile(file)) {
      setError('Unsupported format. Please select a JPG, JPEG, PNG, or WEBP photo.');
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      setError('Photo is too large. Maximum allowed file size is 5 MB.');
      return;
    }

    if (uploadedSrc && uploadedSrc.startsWith('blob:')) {
      URL.revokeObjectURL(uploadedSrc);
    }

    const objectUrl = URL.createObjectURL(file);
    setUploadedMime(file.type || 'image/jpeg');
    setUploadedSrc(objectUrl);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setMode('crop');
  };

  const handlePointerDown = (e) => {
    if (mode !== 'crop') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      originX: offset.x,
      originY: offset.y,
    };
  };

  const handlePointerMove = (e) => {
    if (!dragRef.current || mode !== 'crop') return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setOffset(clampOffset(dragRef.current.originX + dx, dragRef.current.originY + dy));
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const handleSave = async () => {
    if (saving) return;
    setError('');
    setSaving(true);

    try {
      if (mode === 'crop' && cropImgRef.current) {
        const { blob, mimeType } = await exportCroppedCircleBlob(cropImgRef.current, {
          zoom,
          offsetX: offset.x,
          offsetY: offset.y,
          baseScale,
          mimeType: uploadedMime,
        });
        const updatedUser = await uploadUserAvatarBlob({
          email: user?.email,
          blob,
          mimeType,
        });
        onSaved(updatedUser);
      } else {
        const updatedUser = await saveUserProfileAsync({
          currentEmail: user?.email,
          avatar_url: selectedPresetUrl,
        });
        onSaved(updatedUser);
      }
      onClose();
    } catch (err) {
      setError(err?.message || 'Could not save profile picture. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="avatar-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#173C30]/40 p-4 backdrop-blur-[2px]"
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#C8E4D3] bg-[#FFFFFF] shadow-xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-[#C8E4D3] bg-[#DCEFE5]/60 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#087A55] text-white">
              <Camera className="h-3.5 w-3.5" />
            </div>
            <h3 id="avatar-modal-title" className="text-sm font-semibold text-[#173C30]">
              Change Profile Picture
            </h3>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close popup"
            className="cursor-pointer rounded-lg p-1 text-[#668276] transition-colors hover:bg-[#FFFFFF] hover:text-[#173C30]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-4 p-5">
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-[#DC2626]/30 bg-[#DC2626]/8 px-3 py-2 text-xs font-medium text-[#DC2626]"
            >
              {error}
            </div>
          )}

          {/* Circular Crop / Preview Area */}
          <div className="flex flex-col items-center gap-3">
            {mode === 'crop' && uploadedSrc ? (
              <>
                <div
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  style={{ width: CROP_SIZE, height: CROP_SIZE }}
                  className="relative cursor-grab touch-none overflow-hidden rounded-xl border border-[#C8E4D3] bg-[#EAF5EF] active:cursor-grabbing"
                >
                  <img
                    ref={cropImgRef}
                    src={uploadedSrc}
                    alt="Crop preview"
                    draggable={false}
                    onLoad={(e) => {
                      setNaturalSize({
                        width: e.currentTarget.naturalWidth,
                        height: e.currentTarget.naturalHeight,
                      });
                    }}
                    style={{
                      width: renderedWidth || 'auto',
                      height: renderedHeight || 'auto',
                      maxWidth: 'none',
                      left: '50%',
                      top: '50%',
                      transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`,
                    }}
                    className="pointer-events-none absolute select-none"
                  />

                  {/* Circular WhatsApp-style Mask Overlay */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-full ring-[999px] ring-[#173C30]/45"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-full border-2 border-[#FFFFFF]"
                  />
                </div>

                {/* Zoom & Reset Controls */}
                <div className="flex w-full max-w-[260px] items-center gap-2.5">
                  <ZoomIn className="h-3.5 w-3.5 shrink-0 text-[#087A55]" />
                  <input
                    type="range"
                    min="1"
                    max="3"
                    step="0.05"
                    value={zoom}
                    aria-label="Zoom image"
                    onChange={(e) => {
                      const nextZoom = Number(e.target.value);
                      setZoom(nextZoom);
                      setOffset((prev) => clampOffset(prev.x, prev.y, nextZoom));
                    }}
                    className="flex-1 cursor-pointer accent-[#087A55]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setZoom(1);
                      setOffset({ x: 0, y: 0 });
                    }}
                    title="Reset crop position"
                    className="cursor-pointer rounded-md border border-[#C8E4D3] bg-[#EAF5EF] p-1 text-[#668276] hover:bg-[#DCEFE5] hover:text-[#173C30]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="text-[11px] text-[#668276]">
                  Drag photo to adjust position and use slider to zoom
                </p>
              </>
            ) : (
              <div className="flex flex-col items-center gap-2">
                <img
                  src={selectedPresetUrl || DEFAULT_FALLBACK_AVATAR}
                  alt="Selected profile avatar"
                  className="h-36 w-36 rounded-full border-4 border-[#C8E4D3] bg-[#EAF5EF] object-cover shadow-xs"
                />
                <p className="text-[11px] text-[#668276]">
                  JPG, JPEG, PNG or WEBP · Max 5 MB
                </p>
              </div>
            )}
          </div>

          {/* Upload & Remove Controls */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
              onChange={handleFilePicked}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={saving}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#C8E4D3] bg-[#EAF5EF] px-3 text-xs font-semibold text-[#173C30] transition-colors hover:border-[#087A55] hover:bg-[#DCEFE5]"
            >
              <Upload className="h-3.5 w-3.5 text-[#087A55]" />
              <span>Upload Photo</span>
            </button>

            {(mode === 'crop' || (selectedPresetUrl && selectedPresetUrl !== DEFAULT_FALLBACK_AVATAR)) && (
              <button
                type="button"
                onClick={() => {
                  setMode('preset');
                  setSelectedPresetUrl('');
                  setUploadedSrc('');
                  setError('');
                }}
                disabled={saving}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#C8E4D3] bg-[#FFFFFF] px-3 text-xs font-medium text-[#DC2626] transition-colors hover:border-[#DC2626]/40 hover:bg-[#DC2626]/8"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Reset Default</span>
              </button>
            )}
          </div>

          {/* Optional Default Avatars */}
          <div className="space-y-2 border-t border-[#C8E4D3] pt-3">
            <p className="text-xs font-medium text-[#173C30]">Default Avatars</p>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {DEFAULT_AVATAR_PRESETS.map((preset) => {
                const isSelected = mode === 'preset' && selectedPresetUrl === preset.url;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setMode('preset');
                      setSelectedPresetUrl(preset.url);
                      setError('');
                    }}
                    disabled={saving}
                    aria-label={`Select ${preset.label}`}
                    title={preset.label}
                    className={`cursor-pointer rounded-full p-0.5 transition-all ${
                      isSelected
                        ? 'ring-2 ring-[#087A55] ring-offset-2 ring-offset-[#FFFFFF]'
                        : 'hover:scale-105'
                    }`}
                  >
                    <img
                      src={preset.url}
                      alt={preset.label}
                      className="h-11 w-11 rounded-full border border-[#C8E4D3] object-cover"
                    />
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-[#C8E4D3] bg-[#EAF5EF] px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="h-9 cursor-pointer rounded-lg border border-[#C8E4D3] bg-[#FFFFFF] px-4 text-xs font-medium text-[#173C30] transition-colors hover:bg-[#DCEFE5] disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[#087A55] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#065E43] disabled:cursor-not-allowed disabled:opacity-65"
          >
            {saving ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              <>
                <Save className="h-3.5 w-3.5" />
                <span>Save Changes</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
