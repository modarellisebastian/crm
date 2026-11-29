import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useToast } from '../../context/ToastProvider'
import {
  fetchUltimosSaldos,
  fetchMovimientosDelMes,
  actualizarResueltoMovimiento,
  eliminarMovimiento,
  copiarMovimientosDeMes,
  copiarMovimientosPorTipo,
} from '../../services/casaService'
import { mesKey, mesLabel, prevMes, nextMes, formatARS, formatUSD } from './constants'
import ModalSaldos from './ModalSaldos'
import ModalMovimiento from './ModalMovimiento'
import QuickAdd from './QuickAdd'
import './casa.css'
import { FiChevronLeft, FiChevronRight, FiEdit2, FiTrash2, FiCheck, FiDollarSign, FiTrendingDown, FiBarChart2, FiCreditCard, FiSmartphone, FiTrendingUp, FiGlobe, FiBriefcase } from 'react-icons/fi'

export default function FinanzasCasa() {
  const toast = useToast()
  const [mes, setMes] = useState(mesKey())
  const [saldos, setSaldos] = useState(null)
  const [movimientos, setMovimientos] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const [modalSaldos, setModalSaldos] = useState(false)
  const [modalNuevo,  setModalNuevo]  = useState(null)
  const [editando,    setEditando]    = useState(null)
  const [eliminando,  setEliminando]  = useState(null)
  const [copiando,    setCopiando]    = useState(false)
  const [errorCopia,  setErrorCopia]  = useState(null)
  const [copiandoG,   setCopiandoG]   = useState(false)
  const [copiandoI,   setCopiandoI]   = useState(false)

  useEffect(() => {
    async function fetchData() {
      setLoading(true)
      const [{ data: s, error: e1 }, { data: m, error: e2 }] = await Promise.all([
        fetchUltimosSaldos(),
        fetchMovimientosDelMes(mes),
      ])
      if (e1 || e2) setError((e1 || e2).message)
      else { setSaldos(s); setMovimientos(m) }
      setLoading(false)
    }
    fetchData()
  }, [mes])

  const gastos   = movimientos.filter((m) => m.tipo_movimiento === 'egreso')
  const ingresos = movimientos.filter((m) => m.tipo_movimiento === 'ingreso')
  const gastosOrdenados = [...gastos].sort((a, b) => (a.vencimiento_dia ?? 99) - (b.vencimiento_dia ?? 99))

  const tc         = saldos?.tipo_cambio ?? 1500
  const usdActual  = (saldos?.dolarapp_usd ?? 0) + (saldos?.bbva_usd ?? 0)
  const totalPesos = (saldos?.bbva ?? 0) + (saldos?.mercadopago ?? 0) + (saldos?.efectivo ?? 0) + (saldos?.cuenta_dni ?? 0)

  const ingresosPendientesARS = ingresos.filter(i => !i.resuelto && i.moneda === 'ars').reduce((s, i) => s + i.monto, 0)
  const ingresosPendientesUSD = ingresos.filter(i => !i.resuelto && i.moneda === 'usd').reduce((s, i) => s + i.monto, 0)
  const gastosPendientesARS   = gastos.filter(g => !g.resuelto).reduce((s, g) => s + g.monto, 0)
  const totalIngresosARS      = ingresos.filter(i => i.moneda === 'ars').reduce((s, i) => s + i.monto, 0)
  const totalIngresosUSD      = ingresos.filter(i => i.moneda === 'usd').reduce((s, i) => s + i.monto, 0)
  const totalGastosARS        = gastos.reduce((s, g) => s + g.monto, 0)

  const netPesos    = totalPesos + ingresosPendientesARS - gastosPendientesARS
  const usdVender   = netPesos < 0 ? Math.abs(netPesos) / tc : 0
  const usdProyectado = usdActual + ingresosPendientesUSD - usdVender

  // Gasto diario disponible
  const hoy = new Date()
  const diasEnMes = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0).getDate()
  const diasRestantes = diasEnMes - hoy.getDate() + 1 // incluye hoy
  const disponibleARS = Math.max(0, netPesos)
  const gastoDiario = diasRestantes > 0 ? disponibleARS / diasRestantes : 0

  async function toggleResuelto(m) {
    const nuevo = !m.resuelto
    setMovimientos(prev => prev.map(x => x.id === m.id ? { ...x, resuelto: nuevo } : x))
    const { error: err } = await actualizarResueltoMovimiento(m.id, nuevo)
    if (err) setMovimientos(prev => prev.map(x => x.id === m.id ? { ...x, resuelto: m.resuelto } : x))
  }

  async function eliminar(id) {
    setEliminando(id)
    const { error: err } = await eliminarMovimiento(id)
    if (!err) { setMovimientos(prev => prev.filter(x => x.id !== id)); toast('Movimiento eliminado', 'error') }
    else toast('Error al eliminar', 'error')
    setEliminando(null)
  }

  function onGuardarMovimiento(m) {
    setMovimientos(prev => {
      const existe = prev.find(x => x.id === m.id)
      toast(existe ? 'Movimiento actualizado' : 'Movimiento guardado', 'success')
      return existe ? prev.map(x => x.id === m.id ? m : x) : [...prev, m]
    })
    setModalNuevo(null)
    setEditando(null)
  }

  async function copiarGastosAnteriores() {
    setCopiandoG(true)
    const { data, error: err } = await copiarMovimientosPorTipo(prevMes(mes), mes, 'egreso')
    if (!err && data) setMovimientos(prev => [...prev, ...data])
    setCopiandoG(false)
  }

  async function copiarIngresosAnteriores() {
    setCopiandoI(true)
    const { data, error: err } = await copiarMovimientosPorTipo(prevMes(mes), mes, 'ingreso')
    if (!err && data) setMovimientos(prev => [...prev, ...data])
    setCopiandoI(false)
  }

  if (loading) return <div className="d-flex align-items-center gap-2 text-muted p-4"><div className="spinner-border spinner-border-sm" /><span>Cargando…</span></div>
  if (error)   return <p className="text-danger p-4">Error: {error}</p>

  const saldosCards = saldos ? [
    { label: 'BBVA',        valor: saldos.bbva,                moneda: 'ars', icon: <FiCreditCard size={12} /> },
    { label: 'MercadoPago', valor: saldos.mercadopago,         moneda: 'ars', icon: <FiSmartphone size={12} /> },
    { label: 'Efectivo',    valor: saldos.efectivo,            moneda: 'ars', icon: <FiBriefcase size={12} /> },
    { label: 'Cuenta DNI',  valor: saldos.cuenta_dni,          moneda: 'ars', icon: <FiCreditCard size={12} /> },
    { label: 'DolarApp',    valor: saldos.dolarapp_usd,        moneda: 'usd', icon: <FiDollarSign size={12} /> },
    { label: 'BBVA USD',    valor: saldos.bbva_usd,            moneda: 'usd', icon: <FiGlobe size={12} /> },
    { label: 'TC DolarApp', valor: saldos.tipo_cambio,         moneda: 'tc',  icon: <FiTrendingUp size={12} /> },
    { label: 'TC Oficial',  valor: saldos.tipo_cambio_oficial, moneda: 'tc',  icon: <FiBarChart2 size={12} /> },
  ] : []

  const gastosPendientes   = gastos.filter(g => !g.resuelto).length
  const ingresosPendientes = ingresos.filter(i => !i.resuelto).length

  const kpis = [
    {
      label: 'Total en pesos',
      value: formatARS(totalPesos),
      sub: `${ingresos.filter(i => !i.resuelto && i.moneda === 'ars').length} ingresos ARS pendientes`,
      tone: 'text-muted',
    },
    {
      label: 'Gastos fijos del mes',
      value: formatARS(totalGastosARS),
      sub: gastosPendientes > 0 ? `${gastosPendientes} pendientes · ${formatARS(gastosPendientesARS)}` : 'Todo pagado',
      tone: gastosPendientes > 0 ? 'text-warning' : 'text-success',
    },
    {
      label: 'USD proyectado fin de mes',
      value: formatUSD(usdProyectado),
      sub: usdVender > 0 ? `Necesitás vender ~${formatUSD(usdVender)}` : 'No necesitás vender USD',
      tone: usdVender > 0 ? 'text-danger' : 'text-success',
    },
    {
      label: 'Podés gastar por día',
      value: formatARS(gastoDiario),
      sub: `Quedan ${diasRestantes} días en el mes`,
      tone: gastoDiario > 5000 ? 'text-muted' : 'text-danger',
    },
  ]

  function SeccionHeader({ titulo, copiandoX, onCopiar }) {
    return (
      <div className="d-flex align-items-center justify-content-between mb-2">
        <span className="text-muted text-uppercase small fw-semibold" style={{ letterSpacing: '.05em' }}>{titulo}</span>
        <button className="btn btn-link btn-sm p-0 text-muted" disabled={copiandoX} onClick={onCopiar}>
          {copiandoX ? 'Copiando…' : `Copiar ${mesLabel(prevMes(mes))}`}
        </button>
      </div>
    )
  }

  function Acciones({ m }) {
    return (
      <div className="casa-acciones" onClick={(e) => e.stopPropagation()}>
        <button title="Editar" onClick={() => setEditando(m)}><FiEdit2 size={13} /></button>
        <button title="Eliminar" disabled={eliminando === m.id} onClick={() => eliminar(m.id)}><FiTrash2 size={13} /></button>
      </div>
    )
  }

  function Check({ m, title }) {
    return (
      <button type="button" className={`casa-check ${m.resuelto ? 'on' : ''}`} title={title}
        onClick={(e) => { e.stopPropagation(); toggleResuelto(m) }}>
        {m.resuelto && <FiCheck size={12} strokeWidth={3} />}
      </button>
    )
  }

  return (
    <>
      <div className="d-flex flex-column gap-3">

        {/* Encabezado */}
        <div className="d-flex align-items-center justify-content-between flex-wrap gap-3">
          <div>
            <h4 className="fw-semibold mb-0">Finanzas Casa</h4>
            <p className="text-muted small mb-0">Gestión mensual del hogar</p>
          </div>
          <div className="d-flex align-items-center gap-2">
          <Link to="/casa/reporte" className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1">
            <FiBarChart2 size={14} /> Ver reporte
          </Link>
          <div className="d-flex align-items-center gap-1 bg-light rounded px-2 py-1">
            <button className="btn btn-sm btn-link p-1" onClick={() => setMes(prevMes(mes))}>
              <FiChevronLeft size={16} />
            </button>
            <span className="small fw-medium px-2" style={{ minWidth: 130, textAlign: 'center' }}>
              {mesLabel(mes)}
            </span>
            <button className="btn btn-sm btn-link p-1" onClick={() => setMes(nextMes(mes))}>
              <FiChevronRight size={16} />
            </button>
          </div>
          </div>
        </div>

        {/* Saldos */}
        <div>
          <div className="d-flex align-items-center justify-content-between mb-2">
            <span className="text-muted text-uppercase small fw-semibold" style={{ letterSpacing: '.05em' }}>Saldos actuales</span>
            <button className="btn btn-link btn-sm p-0 text-primary" onClick={() => setModalSaldos(true)}>
              {saldos ? 'Actualizar' : 'Cargar saldos'}
            </button>
          </div>
          {saldos ? (
            <div className="card mb-0 overflow-hidden">
              <div className="casa-saldos" style={{ marginRight: -1, marginBottom: -1 }}>
                {saldosCards.map(({ label, valor, moneda, icon }) => (
                  <div key={label} className="casa-saldo">
                    <div className="casa-saldo-label">{icon}{label}</div>
                    <div className={`casa-saldo-valor ${moneda === 'usd' ? 'text-success' : ''}`}>
                      {moneda === 'usd' ? formatUSD(valor)
                        : moneda === 'tc' ? `$${Number(valor ?? 0).toLocaleString('es-AR')}`
                        : formatARS(valor)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="border border-dashed rounded p-4 text-center text-muted">
              <p className="mb-1 small">No hay saldos cargados.</p>
              <button className="btn btn-link btn-sm p-0" onClick={() => setModalSaldos(true)}>Cargar saldos →</button>
            </div>
          )}
        </div>

        {/* Proyección */}
        {saldos && (
          <div className="row g-2">
            {kpis.map(({ label, value, sub, tone }) => (
              <div key={label} className="col-6 col-xl-3">
                <div className="card mb-0 casa-kpi">
                  <div className="casa-kpi-label">{label}</div>
                  <div className="casa-kpi-valor">{value}</div>
                  <div className={`casa-kpi-sub ${tone}`}>{sub}</div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Copiar mes anterior (cuando no hay nada) */}
        {movimientos.length === 0 && (
          <div className="alert alert-primary d-flex align-items-center justify-content-between gap-3 mb-0">
            <span className="small">
              Todavía no cargaste nada este mes. Podés copiar los datos de {mesLabel(prevMes(mes))}.
            </span>
            <button className="btn btn-primary btn-sm flex-shrink-0" disabled={copiando}
              onClick={async () => {
                setCopiando(true); setErrorCopia(null)
                const { data, error: err } = await copiarMovimientosDeMes(prevMes(mes), mes)
                if (err) setErrorCopia(err.message)
                else setMovimientos(prev => [...prev, ...data])
                setCopiando(false)
              }}>
              {copiando ? 'Copiando…' : `Copiar ${mesLabel(prevMes(mes))}`}
            </button>
          </div>
        )}
        {errorCopia && <p className="text-danger small">{errorCopia}</p>}

        {/* Tablas */}
        <div className="row g-3">

          {/* Gastos fijos */}
          <div className="col-12 col-xl-6">
            <SeccionHeader titulo="Gastos fijos" copiandoX={copiandoG} onCopiar={copiarGastosAnteriores} />
            <div className="card mb-0 overflow-hidden">
              {gastos.length > 0 && (
                <table className="casa-table">
                  <thead>
                    <tr>
                      <th style={{ width: 36 }}></th>
                      <th>Concepto</th>
                      <th className="text-center" style={{ width: 60 }}>Día</th>
                      <th className="text-end">Monto</th>
                      <th style={{ width: 64 }}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {gastosOrdenados.map((g) => (
                      <tr key={g.id} className={g.resuelto ? 'is-done' : ''} onClick={() => setEditando(g)}>
                        <td><Check m={g} title={g.resuelto ? 'Pagado — marcar pendiente' : 'Marcar como pagado'} /></td>
                        <td style={{ maxWidth: 0, width: '100%' }}>
                          <div className="casa-nombre text-truncate">{g.nombre}</div>
                          {g.notas && <div className="casa-meta" title={g.notas}>{g.notas}</div>}
                        </td>
                        <td className="text-center text-muted">{g.vencimiento_dia ?? '—'}</td>
                        <td className="text-end casa-monto">{formatARS(g.monto)}</td>
                        <td className="text-end"><Acciones m={g} /></td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td></td>
                      <td className="text-muted small">{gastos.length - gastosPendientes}/{gastos.length} pagados</td>
                      <td></td>
                      <td className="text-end fw-bold">{formatARS(totalGastosARS)}</td>
                      <td></td>
                    </tr>
                  </tfoot>
                </table>
              )}
              {gastos.length === 0 && <p className="text-muted small text-center py-3 mb-0">Sin gastos este mes.</p>}
              <QuickAdd mes={mes} tipo="egreso" onGuardar={onGuardarMovimiento} />
            </div>
          </div>

          {/* Ingresos */}
          <div className="col-12 col-xl-6">
            <SeccionHeader titulo="Ingresos" copiandoX={copiandoI} onCopiar={copiarIngresosAnteriores} />
            <div className="card mb-0 overflow-hidden">
              {ingresos.length > 0 && (
                <table className="casa-table">
                  <thead>
                    <tr>
                      <th style={{ width: 36 }}></th>
                      <th>Cliente / Fuente</th>
                      <th className="text-end">Monto</th>
                      <th style={{ width: 64 }}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {ingresos.map((ing) => (
                      <tr key={ing.id} className={ing.resuelto ? 'is-done' : ''} onClick={() => setEditando(ing)}>
                        <td><Check m={ing} title={ing.resuelto ? 'Cobrado — marcar pendiente' : 'Marcar como cobrado'} /></td>
                        <td style={{ maxWidth: 0, width: '100%' }}>
                          <div className="casa-nombre text-truncate">{ing.nombre}</div>
                          <div className="casa-meta" title={ing.notas || undefined}>
                            {ing.categoria === 'sueldo_usd' ? 'Sueldo USD' : 'Freelance'}
                            {ing.notas && <> · <span className="fst-italic">{ing.notas}</span></>}
                          </div>
                        </td>
                        <td className="text-end">
                          <div className={`casa-monto ${ing.moneda === 'usd' && !ing.resuelto ? 'text-success' : ''}`}>
                            {ing.moneda === 'usd' ? formatUSD(ing.monto) : formatARS(ing.monto)}
                          </div>
                          {ing.moneda === 'usd' && saldos && (
                            <div className="text-muted" style={{ fontSize: 11 }}>≈ {formatARS(ing.monto * tc)}</div>
                          )}
                        </td>
                        <td className="text-end"><Acciones m={ing} /></td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td></td>
                      <td className="text-muted small">{ingresos.length - ingresosPendientes}/{ingresos.length} cobrados</td>
                      <td className="text-end fw-bold">
                        <div>{formatARS(totalIngresosARS)}</div>
                        {totalIngresosUSD > 0 && <div className="text-success">+ {formatUSD(totalIngresosUSD)}</div>}
                      </td>
                      <td></td>
                    </tr>
                  </tfoot>
                </table>
              )}
              {ingresos.length === 0 && <p className="text-muted small text-center py-3 mb-0">Sin ingresos este mes.</p>}
              <QuickAdd mes={mes} tipo="ingreso" onGuardar={onGuardarMovimiento} />
            </div>
          </div>

        </div>
      </div>

      {/* Modales */}
      {modalSaldos && (
        <ModalSaldos saldos={saldos} onGuardar={(d) => { setSaldos(d); setModalSaldos(false) }} onCerrar={() => setModalSaldos(false)} />
      )}
      {(modalNuevo || editando) && (
        <ModalMovimiento
          mes={mes}
          item={editando}
          tipoInicial={modalNuevo}
          onGuardar={onGuardarMovimiento}
          onCerrar={() => { setModalNuevo(null); setEditando(null) }}
        />
      )}
    </>
  )
}
