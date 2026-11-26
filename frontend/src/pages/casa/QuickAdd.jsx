import { useRef, useState } from 'react'
import { FiPlus } from 'react-icons/fi'
import { crearMovimiento } from '../../services/casaService'
import { GASTOS_FIJOS_DEFAULT, INGRESOS_DEFAULT } from './constants'

// Fila de carga rápida: nombre + monto (+ día o moneda) y Enter.
export default function QuickAdd({ mes, tipo, onGuardar }) {
  const esIngreso = tipo === 'ingreso'
  const [nombre, setNombre] = useState('')
  const [monto, setMonto] = useState('')
  const [dia, setDia] = useState('')
  const [moneda, setMoneda] = useState('ars')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState(null)
  const nombreRef = useRef(null)

  async function guardar(e) {
    e.preventDefault()
    if (!nombre.trim() || !monto) { setError('Completá nombre y monto'); return }
    setGuardando(true)
    setError(null)
    const payload = esIngreso
      ? {
          tipo_movimiento: 'ingreso',
          nombre: nombre.trim(),
          categoria: moneda === 'usd' ? 'sueldo_usd' : 'freelance',
          moneda,
          monto: Number(monto),
          vencimiento_dia: null,
          resuelto: false,
          notas: null,
        }
      : {
          tipo_movimiento: 'egreso',
          nombre: nombre.trim(),
          categoria: null,
          moneda: 'ars',
          monto: Number(monto),
          vencimiento_dia: dia ? Number(dia) : null,
          resuelto: false,
          notas: null,
        }
    const { data, error: err } = await crearMovimiento(mes, payload)
    setGuardando(false)
    if (err) { setError(err.message); return }
    onGuardar(data)
    setNombre(''); setMonto(''); setDia('')
    nombreRef.current?.focus()
  }

  const listId = `quick-${tipo}-nombres`

  return (
    <form className="casa-quickadd" onSubmit={guardar}>
      <input ref={nombreRef} list={listId} className="form-control form-control-sm qa-nombre"
        placeholder={esIngreso ? 'Nuevo ingreso…' : 'Nuevo gasto…'}
        value={nombre} onChange={(e) => { setNombre(e.target.value); setError(null) }} />
      <datalist id={listId}>
        {(esIngreso ? INGRESOS_DEFAULT : GASTOS_FIJOS_DEFAULT).map((n) => <option key={n} value={n} />)}
      </datalist>

      {esIngreso && (
        <button type="button" className="btn btn-sm btn-light qa-moneda" title="Cambiar moneda"
          onClick={() => setMoneda((m) => (m === 'ars' ? 'usd' : 'ars'))}>
          {moneda === 'usd' ? 'US$' : '$'}
        </button>
      )}

      <input type="number" min="0" step="any" className="form-control form-control-sm qa-monto"
        placeholder="Monto" value={monto} onChange={(e) => { setMonto(e.target.value); setError(null) }} />

      {!esIngreso && (
        <input type="number" min="1" max="31" className="form-control form-control-sm qa-dia"
          placeholder="Día" value={dia} onChange={(e) => setDia(e.target.value)} />
      )}

      <button type="submit" className="btn btn-sm btn-primary qa-btn" disabled={guardando} title="Agregar (Enter)">
        {guardando ? <span className="spinner-border spinner-border-sm" /> : <FiPlus size={16} strokeWidth={2.5} />}
      </button>

      {error && <div className="qa-error text-danger">{error}</div>}
    </form>
  )
}
