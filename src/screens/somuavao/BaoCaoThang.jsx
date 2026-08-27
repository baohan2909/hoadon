import React, { useState, useEffect } from 'react'
import { data } from '../../lib/api'
import { money } from '../../lib/fmt'
import { Sel, Spin } from '../../lib/ui'

export default function BaoCaoThang() {
  const [kyOptions, setKyOptions] = useState([])
  const [ky, setKy] = useState('')
  const [bc, setBc] = useState(null)
  const [loading, setLoading] = useState(false)
  const [dangXuat, setDangXuat] = useState(false)

  useEffect(() => {
    data.kyDem().then(r => {
      const opts = (r?.rows || []).map(k => ({ v: k.ma_ky, label: `${k.ma_ky.slice(5, 7)}/${k.ma_ky.slice(0, 4)} · ${k.so_to} tờ` }))
      setKyOptions(opts)
      if (opts.length) { setKy(opts[0].v); xem(opts[0].v) }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function xem(k) {
    setLoading(true)
    const r = await data.baoCaoThang(k || ky)
    if (r?.ok) setBc(r)
    setLoading(false)
  }

  async function xuatBaoCao() {
    if (!bc) return
    setDangXuat(true)
    const ExcelJS = (await import('exceljs')).default
    const wb = new ExcelJS.Workbook()
    const ws = wb.addWorksheet('Báo cáo')
    ws.addRow(['BÁO CÁO ĐỐI CHIẾU MUA VÀO — KỲ ' + ky])
    ws.addRow([])
    ws.addRow(['Nguồn', 'Số tờ', 'Tổng tiền', 'Tổng thuế'])
    ws.addRow(['Cổng thuế (tải về)', bc.cong_so_to, bc.cong_tien, bc.cong_thue])
    ws.addRow(['Bàn kế toán (đã đưa vào)', bc.ban_so_to, bc.ban_tien, bc.ban_thue])
    ws.addRow(['Đã xuất Bravo', bc.xuat_so_to, bc.xuat_tien, bc.xuat_thue])
    ws.getRow(1).font = { bold: true, size: 14, color: { argb: 'FF14213A' } }
    ws.getRow(3).font = { bold: true, color: { argb: 'FFFFFFFF' } }
    ws.getRow(3).eachCell(c => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF14213A' } } })
    ws.columns = [{ width: 28 }, { width: 12 }, { width: 16 }, { width: 16 }]
    const buf = await wb.xlsx.writeBuffer()
    const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob); a.download = `BaoCao-MuaVao-${ky}.xlsx`; a.click()
    URL.revokeObjectURL(a.href)
    setDangXuat(false)
  }

  const lechCongBan = bc ? bc.cong_so_to - bc.ban_so_to : 0
  const lechBanXuat = bc ? bc.ban_so_to - bc.xuat_so_to : 0

  return (
    <div>
      <div className="card">
        <div className="grid4">
          <div><label className="lbl">Kỳ</label>
            <Sel value={ky} onChange={v => { setKy(v); xem(v) }} options={kyOptions} placeholder="Chọn kỳ" /></div>
          <div><label className="lbl">&nbsp;</label>
            <button className="btn-ghost" style={{ width: '100%' }} onClick={() => xem(ky)} disabled={loading}>{loading ? <Spin /> : 'Xem lại'}</button></div>
          <div><label className="lbl">&nbsp;</label>
            <button className="btn-ai" style={{ width: '100%' }} onClick={xuatBaoCao} disabled={!bc || dangXuat}>{dangXuat ? <Spin /> : 'Xuất báo cáo Excel'}</button></div>
        </div>
      </div>

      {loading && <div className="center-pad"><Spin /></div>}

      {!loading && bc && (
        <>
          <div className="card">
            <div className="card-t">Đối chiếu 3 nguồn — kỳ {ky.slice(5, 7)}/{ky.slice(0, 4)}</div>
            <div className="doichieu-3">
              <div className={'doichieu-col' + (lechCongBan !== 0 ? ' lech' : '')}>
                <div className="t">Cổng thuế (đã tải)</div>
                <div className="n">{bc.cong_so_to}</div>
                <div className="money2">{money(bc.cong_tien)} · thuế {money(bc.cong_thue)}</div>
              </div>
              <div className="doichieu-col">
                <div className="t">Bàn kế toán</div>
                <div className="n">{bc.ban_so_to}</div>
                <div className="money2">{money(bc.ban_tien)} · thuế {money(bc.ban_thue)}</div>
              </div>
              <div className={'doichieu-col' + (lechBanXuat !== 0 ? ' lech' : '')}>
                <div className="t">Đã xuất Bravo</div>
                <div className="n">{bc.xuat_so_to}</div>
                <div className="money2">{money(bc.xuat_tien)} · thuế {money(bc.xuat_thue)}</div>
              </div>
            </div>
            <div style={{ marginTop: 14 }}>
              {lechCongBan > 0 && <div className="hint" style={{ color: 'var(--magenta)' }}>⚠ Còn {lechCongBan} tờ đã tải về cổng nhưng CHƯA đưa vào bàn nào của kỳ này.</div>}
              {lechCongBan < 0 && <div className="hint" style={{ color: 'var(--magenta)' }}>⚠ Bàn có nhiều hơn cổng {Math.abs(lechCongBan)} tờ — có thể do gộp nhiều kỳ vào 1 bàn.</div>}
              {lechCongBan === 0 && lechBanXuat === 0 && bc.ban_so_to > 0 && <div className="hint" style={{ color: 'var(--green)' }}>✓ Khớp tuyệt đối cả 3 nguồn.</div>}
              {lechBanXuat > 0 && <div className="hint" style={{ color: 'var(--gold)' }}>Còn {lechBanXuat} tờ trong bàn chưa xuất Bravo.</div>}
            </div>
          </div>
        </>
      )}

      {!loading && !bc && <div className="hint">Chọn kỳ để xem đối chiếu.</div>}
    </div>
  )
}
