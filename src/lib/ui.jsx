import React, { useState, useRef, useEffect } from 'react'

// ---------- Sel: dropdown có ô tìm (tự bật khi >8 mục) ----------
export function Sel({ value, onChange, options, placeholder = 'Chọn…', style }) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const box = useRef(null)
  useEffect(() => {
    const h = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [])
  const cur = options.find((o) => o.v === value)
  const searchable = options.length > 8
  const list = q ? options.filter((o) => o.label.toLowerCase().includes(q.toLowerCase())) : options
  return (
    <div className="sel" ref={box} style={style}>
      <button type="button" className={'sel-btn' + (cur ? '' : ' ph')} onClick={() => setOpen(!open)}>
        {cur ? cur.label : placeholder}
      </button>
      {open && (
        <div className="sel-pop">
          {searchable && (
            <input className="sel-search" autoFocus placeholder="Tìm…" value={q}
              onChange={(e) => setQ(e.target.value)} />
          )}
          {list.map((o) => (
            <div key={o.v ?? '_'} className={'sel-item' + (o.v === value ? ' on' : '')}
              onClick={() => { onChange(o.v); setOpen(false); setQ('') }}>
              <span>{o.label}</span>
            </div>
          ))}
          {list.length === 0 && <div className="sel-item muted">Không có kết quả</div>}
        </div>
      )}
    </div>
  )
}

// ---------- DateBox ----------
export function DateBox({ value, onChange }) {
  return (
    <div className="datebox">
      <input type="date" value={value || ''} onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}

// ---------- Chip ----------
export const Chip = ({ kind = '', children }) => <span className={'chip ' + kind}>{children}</span>

// ---------- Spinner ----------
export const Spin = () => <span className="spin" />

// ---------- Thanh tiến độ ----------
export function ProgressBar({ nhan, pct, so }) {
  const p = Math.max(0, Math.min(100, Math.round(pct)))
  return (
    <div>
      <div className="kt-info">
        <span className="kt-nhan">{nhan}</span>
        {so != null && <span className="kt-so"><b>{so}</b></span>}
      </div>
      <div className="kt-bar">
        <div className="kt-fill" style={{ width: p + '%' }}>
          <span className="kt-song" />
          <span className="kt-pct">{p}%</span>
        </div>
      </div>
    </div>
  )
}

// ---------- Drawer (overlay style gắn thẳng theo bài học modal) ----------
export function Drawer({ children, onClose }) {
  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, background: 'rgba(20,33,58,.5)', zIndex: 60,
        display: 'flex', justifyContent: 'flex-end',
      }}
    >
      <div className="drawer" onClick={(e) => e.stopPropagation()}>{children}</div>
    </div>
  )
}
