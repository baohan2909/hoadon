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
import BaoCao from './screens/BaoCao.jsx'
import SoMuaVao from './screens/SoMuaVao.jsx'
import TroLyAI from './screens/TroLyAI.jsx'
import { data } from './lib/api'

const APP_VERSION = 'v0.73'   // lớn +0.1 · nhỏ +0.01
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
  <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
)
const ICONS = {
  tq: 'M4 13h6a1 1 0 001-1V4a1 1 0 00-1-1H4a1 1 0 00-1 1v8a1 1 0 001 1zM14 21h6a1 1 0 001-1v-8a1 1 0 00-1-1h-6a1 1 0 00-1 1v8a1 1 0 001 1zM14 8h6a1 1 0 001-1V4a1 1 0 00-1-1h-6a1 1 0 00-1 1v3a1 1 0 001 1zM4 21h6a1 1 0 001-1v-3a1 1 0 00-1-1H4a1 1 0 00-1 1v3a1 1 0 001 1z',
  tai: 'M12 3v10m0 0l3.5-3.5M12 13l-3.5-3.5M5 15v3a2 2 0 002 2h10a2 2 0 002-2v-3',
  kho: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9',
  bangke: 'M7 3h7l5 5v11a2 2 0 01-2 2H7a2 2 0 01-2-2V5a2 2 0 012-2zM14 3v5h5M9 13h6M9 17h4',
  ky: 'M4 5h16a1 1 0 011 1v13a2 2 0 01-2 2H5a2 2 0 01-2-2V6a1 1 0 011-1zM3 9h18M8 3v4M16 3v4M8 14h.01M12 14h.01M16 14h.01',
  congno: 'M3 8a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2zM3 10h18M16 14h2',
  doichieu: 'M4 6h9M4 12h9M4 18h6M20 7l-3 3-1.5-1.5M20 15l-3 3-1.5-1.5',
  baocao: 'M5 20v-5M10 20V8M15 20v-9M20 20V5M3 20h18',
  ruiro: 'M10.3 4.3l-7 12A2 2 0 005 19.3h14a2 2 0 001.7-3l-7-12a2 2 0 00-3.4 0zM12 9v4M12 16.5v.5',
  ai: 'M12 3l1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6zM18.5 14l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z',
  cty: 'M4 21V6a1 1 0 011-1h8a1 1 0 011 1v15M14 21V10a1 1 0 011-1h4a1 1 0 011 1v11M3 21h18M7.5 9h.01M10.5 9h.01M7.5 13h.01M10.5 13h.01M7.5 17h.01M10.5 17h.01',
  smv: 'M4 4h11l5 5v11a1 1 0 01-1 1H4a1 1 0 01-1-1V5a1 1 0 011-1zM14 4v5h5M8 13h8M8 17h5',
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
        <div {...nav('tongquan')}><Ic d={ICONS.tq} /><span className="txt">Tổng quan</span></div>
        <div {...nav('tai')}><Ic d={ICONS.tai} /><span className="txt">Tải hóa đơn</span></div>
        <div {...nav('kho')}><Ic d={ICONS.kho} /><span className="txt">Kho hóa đơn</span></div>

        <div className="side-sec">Kế toán</div>
        <div {...nav('bangke')}><Ic d={ICONS.bangke} /><span className="txt">Bảng kê thuế</span></div>
        <div {...nav('somuavao')}><Ic d={ICONS.smv} /><span className="txt">Sổ mua vào</span></div>
        <div {...nav('ky')}><Ic d={ICONS.ky} /><span className="txt">Kỳ kê khai</span></div>
        <div {...nav('congno')}><Ic d={ICONS.congno} /><span className="txt">Công nợ &amp; Sao kê</span></div>
        <div {...nav('doichieu')}><Ic d={ICONS.doichieu} /><span className="txt">Đối chiếu tờ khai</span></div>
        <div {...nav('baocao')}><Ic d={ICONS.baocao} /><span className="txt">Báo cáo &amp; Thống kê</span></div>

        <div className="side-sec">Giám sát</div>
        <div {...nav('ruiro')}>
          <Ic d={ICONS.ruiro} /><span className="txt">Trung tâm rủi ro</span>
          {soCanhBao > 0 && <span className="side-badge">{soCanhBao > 99 ? '99+' : soCanhBao}</span>}
        </div>

        <div className="side-sec">AI</div>
        <div {...nav('ai')}><Ic d={ICONS.ai} /><span className="txt">Trợ lý AI</span></div>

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
        {screen === 'baocao' && <BaoCao />}
        {screen === 'somuavao' && <SoMuaVao />}
        {screen === 'ruiro' && <RuiRo session={session} onExpire={onExpire} onDoc={demCanhBao} />}
        {screen === 'ai' && <TroLyAI />}
      </main>
    </div>
  )
}
