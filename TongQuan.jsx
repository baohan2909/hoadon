import React, { useState, useEffect } from 'react'
import { data } from '../lib/api'
import { money, isoMonthStart, isoToday } from '../lib/fmt'
import { DateBox, Spin } from '../lib/ui'

const Card = ({ lab, num, u, sub, warn }) => (
  <div className={'the-g' + (warn ? ' warn' : '')}>
    <div className="lab">{lab}</div>
    <div className="num">{num}<span className="u">{u}</span></div>
    {sub && <div className="sub">{sub}</div>}
  </div>
)

export default function TongQuan() {
  const [tu, setTu] = useState(isoMonthStart())
  const [den, setDen] = useState(isoToday())
  const [s, setS] = useState(null)
  const [loading, setLoading] = useState(false)

  async function tai() {
    setLoading(true)
    const j = await data.stats(tu, den)
    setLoading(false)
    setS(j.ok ? j : null)
  }
  useEffect(() => { tai() }, [])

  const mua = s?.mua || {}, ban = s?.ban || {}
  const ttxly = s?.ttxly_phanbo || {}

  return (
    <div>
      <div className="cmdbar">
        <h1>Tổng quan</h1>
        <div className="sub">Bức tranh hóa đơn theo khoảng thời gian</div>
        <div className="row">
          <div style={{ minWidth: 150 }}><DateBox value={tu} onChange={setTu} /></div>
          <span className="hd-gio">→</span>
          <div style={{ minWidth: 150 }}><DateBox value={den} onChange={setDen} /></div>
          <button className="btn-hd" onClick={tai}>{loading ? <Spin /> : 'Xem'}</button>
        </div>
      </div>

      {!s ? (
        <div className="card center-pad">{loading ? <Spin /> : 'Chưa có dữ liệu — hãy tải hóa đơn ở mục "Tải hóa đơn".'}</div>
      ) : (
        <>
          <div className="stat-row">
            <Card lab="Hóa đơn mua vào" num={money(mua.count || 0)} u="tờ" sub={`Chưa thuế: ${money(mua.cthue || 0)}đ`} />
            <Card lab="VAT đầu vào" num={money(mua.thue || 0)} u="đ" sub="Thuế được khấu trừ (tạm tính)" />
            <Card lab="Hóa đơn bán ra" num={money(ban.count || 0)} u="tờ" sub={`Chưa thuế: ${money(ban.cthue || 0)}đ`} />
            <Card lab="VAT đầu ra" num={money(ban.thue || 0)} u="đ" sub="Thuế phải nộp (tạm tính)" />
          </div>

          <div className="grid2">
            <div className="the-g warn">
              <div className="lab">Chênh lệch VAT (ra − vào)</div>
              <div className="num">{money((ban.thue || 0) - (mua.thue || 0))}<span className="u">đ</span></div>
              <div className="sub">Chỉ là con số tạm tính từ hóa đơn đã tải — chưa phải tờ khai thuế.</div>
            </div>

            <div className="card" style={{ margin: 0 }}>
              <div className="card-t">Phân bố trạng thái xử lý (mã ttxly từ cổng thuế)</div>
              {Object.keys(ttxly).length === 0 ? (
                <div className="muted small">Chưa có dữ liệu.</div>
              ) : (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {Object.entries(ttxly).sort((a, b) => b[1] - a[1]).map(([k, v]) => (
                    <span key={k} className="chip gray">mã {k}: <b style={{ marginLeft: 4 }}>{money(v)}</b></span>
                  ))}
                </div>
              )}
              <div className="hint">Bảng mã → nhãn tiếng Việt sẽ gắn ở bước sau khi thấy dữ liệu thật (để không đoán sai).</div>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
