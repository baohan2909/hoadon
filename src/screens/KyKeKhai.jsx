import React, { useState, useEffect } from 'react'
import { data } from '../lib/api'
import { money, dateVN } from '../lib/fmt'
import { Sel, Chip, Spin } from '../lib/ui'

export default function KyKeKhai() {
  const [rows, setRows] = useState([])
  const [tk, setTk] = useState({})
  const [nam, setNam] = useState(new Date().getFullYear())
  const [loaiKy, setLoaiKy] = useState('thang')
  const [busy, setBusy] = useState(false)
  const [ganKq, setGanKq] = useState(null)

  const load = async () => {
    setBusy(true)
    const r = await data.kyList()
    if (r.ok) {
      setRows(r.rows || [])
      const m = {}; for (const t of (r.thong_ke || [])) m[t.ma_ky] = t
      setTk(m)
    }
    setBusy(false)
  }
  useEffect(() => { load() }, [])

  const tao = async () => {
    setBusy(true)
    const r = await data.kyTao(nam, loaiKy)
    if (!r.ok) alert('Tạo kỳ lỗi: ' + JSON.stringify(r.kq || r.loi))
    await load()
  }
  const gan = async () => {
    setBusy(true)
    const r = await data.ganKy()
    setGanKq(r.ok ? r.kq : null)
    if (!r.ok) alert('Gán kỳ lỗi')
    await load()
  }
  const khoa = async (k) => {
    const dangMo = k.trang_thai === 'mo'
    if (dangMo && !confirm(`Khóa kỳ ${k.ma_ky}?\nHóa đơn về sau khi khóa sẽ tự chuyển sang kỳ mở kế tiếp và được cảnh báo "về muộn".`)) return
    setBusy(true)
    await data.kyKhoa(k.ma_ky, dangMo)
    await load()
  }

  return (
    <div>
      <div className="cmdbar">
        <h1>Kỳ kê khai</h1>
        <div className="sub">Tạo kỳ tháng/quý · gán hóa đơn vào kỳ · khóa kỳ sau khi nộp tờ khai</div>
      </div>

      <div className="card">
        <div className="grid4">
          <div><label className="lbl">Năm</label>
            <input className="inp" type="number" value={nam} onChange={e => setNam(Number(e.target.value))} /></div>
          <div><label className="lbl">Loại kỳ</label>
            <Sel value={loaiKy} onChange={setLoaiKy} options={[
              { v: 'thang', label: 'Theo tháng (12 kỳ)' },
              { v: 'quy', label: 'Theo quý (4 kỳ)' },
            ]} /></div>
          <div><label className="lbl">&nbsp;</label>
            <button className="btn-teal" style={{ width: '100%' }} onClick={tao} disabled={busy}>Tạo kỳ năm {nam}</button></div>
          <div><label className="lbl">&nbsp;</label>
            <button className="btn-ai" style={{ width: '100%' }} onClick={gan} disabled={busy}>
              {busy ? <Spin /> : 'Gán kỳ cho hóa đơn'}</button></div>
        </div>
        {ganKq && (
          <div className="hint" style={{ marginTop: 10 }}>
            Đã gán <b>{money(ganKq.gan)}</b> hóa đơn vào kỳ · <b>{money(ganKq.ve_muon)}</b> hóa đơn về muộn (đã chuyển sang kỳ mở kế tiếp).
          </div>
        )}
        <div className="hint" style={{ marginTop: 8 }}>
          Dùng đúng <b>một</b> loại kỳ theo cách công ty kê khai (tháng hoặc quý). Sau mỗi đợt tải app tự gán kỳ; nút này để gán lại thủ công.
        </div>
      </div>

      <div className="card" style={{ padding: 0, overflowX: 'auto' }}>
        <table className="tbl">
          <thead><tr>
            <th>Kỳ</th><th>Khoảng ngày</th><th>Số HĐ</th><th>Về muộn</th>
            <th>Thuế mua vào</th><th>Thuế bán ra</th><th>Trạng thái</th><th></th>
          </tr></thead>
          <tbody>
            {rows.map(k => {
              const t = tk[k.ma_ky] || {}
              return (
                <tr key={k.ma_ky}>
                  <td style={{ fontFamily: 'var(--mono)', fontWeight: 700 }}>{k.ma_ky}</td>
                  <td>{dateVN(k.tu_ngay)} – {dateVN(k.den_ngay)}</td>
                  <td className="money">{money(t.so_hd || 0)}</td>
                  <td>{t.so_muon > 0 ? <Chip kind="warn">{money(t.so_muon)}</Chip> : '0'}</td>
                  <td className="money">{money(t.thue_mua || 0)}</td>
                  <td className="money">{money(t.thue_ban || 0)}</td>
                  <td>{k.trang_thai === 'da_khoa'
                    ? <Chip kind="gray">Đã khóa{k.khoa_luc ? ' · ' + dateVN(k.khoa_luc) : ''}</Chip>
                    : <Chip kind="ok">Đang mở</Chip>}</td>
                  <td>
                    <button className="btn-ghost" onClick={() => khoa(k)} disabled={busy}>
                      {k.trang_thai === 'mo' ? 'Khóa' : 'Mở lại'}
                    </button>
                  </td>
                </tr>
              )
            })}
            {rows.length === 0 && <tr><td colSpan={8}><div className="center-pad">Chưa có kỳ nào — tạo kỳ cho năm ở trên.</div></td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  )
}
