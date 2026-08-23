import React, { useState, useEffect } from 'react'
import DangNhap from './screens/DangNhap.jsx'
import TongQuan from './screens/TongQuan.jsx'
import TaiHoaDon from './screens/TaiHoaDon.jsx'
import KhoHoaDon from './screens/KhoHoaDon.jsx'
import BangKe from './screens/BangKe.jsx'
import KyKeKhai from './screens/KyKeKhai.jsx'
import RuiRo from './screens/RuiRo.jsx'
import CongNo from './screens/CongNo.jsx'
import DoiChieuToKhai from './screens/DoiChieuToKhai.jsx'
import TroLyAI from './screens/TroLyAI.jsx'
import { data } from './lib/api'

const APP_VERSION = 'v0.40'   // lớn +0.1 · nhỏ +0.01
const SS_KEY = 'ns_hd_session'
const expired = (exp) => exp && new Date(exp) < new Date()

function loadSession() {
  try {
    const s = JSON.parse(sessionStorage.getItem(SS_KEY) || 'null')
    if (s && !expired(s.exp)) return s
  } catch (_) {}
  return null
}

const Ic = ({ d }) => (
  <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
)
const ICONS = {
  tq: 'M3 13h8V3H3zM13 21h8V11h-8zM13 3v6h8V3zM3 21h8v-6H3z',
  tai: 'M12 3v12m0 0l-4-4m4 4l4-4M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2',
  kho: 'M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10',
  bangke: 'M8 2h8l4 4v14a2 2 0 01-2 2H8a2 2 0 01-2-2V4a2 2 0 012-2zM8 12h8M8 16h5',
  ky: 'M3 5h18v16H3zM3 9h18M8 3v4M16 3v4',
  ruiro: 'M12 3l10 18H2zM12 10v5M12 18.5v.5',
  congno: 'M2 7h20v10H2zM12 10a2.5 2.5 0 100 5 2.5 2.5 0 000-5',
  ai: 'M12 3l1.8 4.6L18 9l-4.2 1.4L12 15l-1.8-4.6L6 9l4.2-1.4zM19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9z',
  cty: 'M3 21h18M5 21V5a2 2 0 012-2h6a2 2 0 012 2v16M9 7h2M9 11h2M9 15h2M15 9h4a2 2 0 012 2v10',
  doichieu: 'M9 11l3 3L22 4M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11',
}

export default function App() {
  const [session, setSession] = useState(loadSession)
  const [screen, setScreen] = useState('tongquan')
  const [soCanhBao, setSoCanhBao] = useState(0)

  useEffect(() => {
    if (session) sessionStorage.setItem(SS_KEY, JSON.stringify(session))
    else sessionStorage.removeItem(SS_KEY)
  }, [session])

  const demCanhBao = async () => {
    const r = await data.canhbaoList({ trang_thai: 'moi', limit: 1 })
    if (r.ok) setSoCanhBao(r.total || 0)
  }
  useEffect(() => { if (session) demCanhBao() }, [session])
  useEffect(() => { if (session && (screen === 'ruiro' || screen === 'tongquan')) demCanhBao() }, [screen])

  if (!session) return <DangNhap onLogin={setSession} />

  const onExpire = () => { alert('Phiên cổng thuế đã hết hạn — vui lòng đăng nhập lại.'); setSession(null) }
  const nav = (k) => ({ className: 'side-item' + (screen === k ? ' on' : ''), onClick: () => setScreen(k) })

  return (
    <div className="app">
      <aside className="side">
        <div className="brand">
          <div className="logo">NS</div>
          <div><b>NS INVOICE <span className="ver">{APP_VERSION}</span></b><span>Trung tâm Hóa đơn 360°</span></div>
        </div>

        <div className="side-sec">Tác nghiệp</div>
        <div {...nav('tongquan')}><Ic d={ICONS.tq} />Tổng quan</div>
        <div {...nav('tai')}><Ic d={ICONS.tai} />Tải hóa đơn</div>
        <div {...nav('kho')}><Ic d={ICONS.kho} />Kho hóa đơn</div>

        <div className="side-sec">Kế toán</div>
        <div {...nav('bangke')}><Ic d={ICONS.bangke} />Bảng kê thuế</div>
        <div {...nav('ky')}><Ic d={ICONS.ky} />Kỳ kê khai</div>
        <div {...nav('congno')}><Ic d={ICONS.congno} />Công nợ &amp; Sao kê</div>
        <div {...nav('doichieu')}><Ic d={ICONS.doichieu} />Đối chiếu tờ khai</div>

        <div className="side-sec">Giám sát</div>
        <div {...nav('ruiro')}>
          <Ic d={ICONS.ruiro} />Trung tâm rủi ro
          {soCanhBao > 0 && <span className="side-badge">{soCanhBao > 99 ? '99+' : soCanhBao}</span>}
        </div>

        <div className="side-sec">AI</div>
        <div {...nav('ai')}><Ic d={ICONS.ai} />Trợ lý AI</div>

        <div className="side-sec">Giai đoạn tiếp theo</div>
        <div className="side-soon">NCC · Bản đồ giá</div>
        <div className="side-soon">Đối chiếu Nhanh.vn</div>

        <div className="side-foot">
          <div className="user-chip">
            <Ic d={ICONS.cty} />
            <span className="m">MST {session.mst}</span>
          </div>
          <button className="btn-ghost" style={{ width: '100%', marginTop: 8 }} onClick={() => setSession(null)}>Đăng xuất</button>
        </div>
      </aside>

      <main className="main">
        {screen === 'tongquan' && <TongQuan />}
        {screen === 'tai' && <TaiHoaDon session={session} onExpire={onExpire} goKho={() => setScreen('kho')} />}
        {screen === 'kho' && <KhoHoaDon session={session} onExpire={onExpire} />}
        {screen === 'bangke' && <BangKe />}
        {screen === 'ky' && <KyKeKhai />}
        {screen === 'congno' && <CongNo session={session} onExpire={onExpire} />}
        {screen === 'doichieu' && <DoiChieuToKhai />}
        {screen === 'ruiro' && <RuiRo session={session} onExpire={onExpire} onDoc={demCanhBao} />}
        {screen === 'ai' && <TroLyAI />}
      </main>
    </div>
  )
}
