import React, { useState, useEffect } from 'react'
import { portal } from '../lib/api'
import { Chip, Spin } from '../lib/ui'

export default function DangNhap({ onLogin }) {
  const [mst, setMst] = useState('')
  const [pw, setPw] = useState('')
  const [cap, setCap] = useState('')
  const [svg, setSvg] = useState('')
  const [ckey, setCkey] = useState('')
  const [loadingCap, setLoadingCap] = useState(false)
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState('')

  async function layCaptcha() {
    setLoadingCap(true); setErr(''); setSvg('')
    const j = await portal.captcha()
    setLoadingCap(false)
    if (j.ok) { setSvg(j.svg || ''); setCkey(j.ckey) }
    else setErr('Không lấy được captcha' + (j.status ? ` (mã ${j.status})` : '') + '. ' + (j.chi_tiet || j.loi || ''))
  }
  useEffect(() => { layCaptcha() }, [])

  async function dangNhap() {
    setErr('')
    if (!mst || !pw || !cap) { setErr('Nhập đủ MST, mật khẩu và captcha.'); return }
    setLoading(true)
    const j = await portal.login(mst.trim(), pw, cap.trim(), ckey)
    setLoading(false)
    if (j.ok) onLogin({ token: j.token, exp: j.exp, mst: mst.trim() })
    else {
      setErr('Đăng nhập lỗi' + (j.status ? ` (mã ${j.status})` : '') + '. ' + (j.chi_tiet || j.loi || 'Kiểm tra lại thông tin/captcha.'))
      layCaptcha(); setCap('')
    }
  }

  return (
    <div className="gate">
      <div className="gate-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 18 }}>
          <div className="logo" style={{ width: 42, height: 42, borderRadius: 12, background: 'var(--grad)', color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 700, boxShadow: '0 0 16px rgba(63,182,168,.45)' }}>NS</div>
          <div>
            <div style={{ fontSize: 17, fontWeight: 700 }}>NS INVOICE</div>
            <div className="small muted">Đăng nhập cổng thuế để bắt đầu</div>
          </div>
        </div>

        <label className="lbl">Mã số thuế</label>
        <input className="inp" value={mst} onChange={(e) => setMst(e.target.value)} placeholder="03xxxxxxxx" />

        <label className="lbl" style={{ marginTop: 12 }}>Mật khẩu <span className="muted">(không lưu ở đâu cả)</span></label>
        <input className="inp" type="password" value={pw} onChange={(e) => setPw(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && dangNhap()} />

        <label className="lbl" style={{ marginTop: 12 }}>Mã captcha</label>
        <div style={{ display: 'flex', gap: 10, alignItems: 'stretch' }}>
          <div className="capimg" style={{ flex: 1 }}>
            {loadingCap ? <Spin /> : (svg ? <span dangerouslySetInnerHTML={{ __html: svg }} /> : <span className="muted small">không có</span>)}
          </div>
          <button className="btn-mini" onClick={layCaptcha} title="Đổi captcha">↻</button>
        </div>
        <input className="inp" style={{ marginTop: 8 }} value={cap} onChange={(e) => setCap(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && dangNhap()} placeholder="Nhập ký tự trong ảnh" />

        {err && <div style={{ marginTop: 12 }}><Chip kind="err">{err}</Chip></div>}

        <button className="btn-ai" style={{ width: '100%', marginTop: 18, height: 46 }} onClick={dangNhap} disabled={loading}>
          {loading ? <><Spin /> Đang đăng nhập…</> : 'Đăng nhập'}
        </button>
      </div>
    </div>
  )
}
