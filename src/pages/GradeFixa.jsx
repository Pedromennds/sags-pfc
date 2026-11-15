import { useEffect, useState } from 'react'
import { Plus, Trash2, UploadCloud, Send } from 'lucide-react'
import AdminLayout from '../components/admin/AdminLayout'
import { ApiError, blocosApi, horariosApi, reservasApi, salasApi } from '../lib/api'
import { useToast } from '../context/ToastContext'
import { hhmm } from '../lib/tempoUtil'
import './grade-fixa.css'

const diasSemana = [
  { id: 'seg', label: 'Segunda' },
  { id: 'ter', label: 'Terça' },
  { id: 'qua', label: 'Quarta' },
  { id: 'qui', label: 'Quinta' },
  { id: 'sex', label: 'Sexta' },
  { id: 'sab', label: 'Sábado' },
]

function linhaVazia() {
  return {
    id: `linha-${Math.random().toString(36).slice(2, 9)}`,
    salaId: '', diaId: '', horarioId: '', codigoMateria: '', nomeMateria: '', professorResponsavel: '',
  }
}

export default function GradeFixa() {
  const [linhas, setLinhas] = useState([linhaVazia()])
  const [csvTexto, setCsvTexto] = useState('')
  const [salas, setSalas] = useState([])
  const [blocos, setBlocos] = useState([])
  const [horarios, setHorarios] = useState([])
  const [carregando, setCarregando] = useState(true)
  const [erroLista, setErroLista] = useState('')
  const [publicando, setPublicando] = useState(false)
  const mostrarToast = useToast()

  useEffect(() => {
    let cancelado = false
    async function carregar() {
      setCarregando(true)
      setErroLista('')
      try {
        const [listaSalas, listaBlocos, listaHorarios] = await Promise.all([
          salasApi.listar(),
          blocosApi.listar(),
          horariosApi.listar(),
        ])
        if (cancelado) return
        setSalas(listaSalas)
        setBlocos(listaBlocos)
        setHorarios(listaHorarios)
      } catch (e) {
        if (!cancelado) setErroLista(e instanceof ApiError ? e.message : 'Não foi possível carregar salas e horários.')
      } finally {
        if (!cancelado) setCarregando(false)
      }
    }
    carregar()
    return () => { cancelado = true }
  }, [])

  function atualizarLinha(id, campo, valor) {
    setLinhas((prev) => prev.map((l) => l.id === id ? { ...l, [campo]: valor } : l))
  }

  function adicionarLinha() {
    setLinhas((prev) => [...prev, linhaVazia()])
  }

  function removerLinha(id) {
    setLinhas((prev) => prev.length > 1 ? prev.filter((l) => l.id !== id) : prev)
  }

  function importarCsv() {
    const linhasTexto = csvTexto.trim().split('\n').filter(Boolean)
    if (linhasTexto.length === 0) {
      mostrarToast('Cole ao menos uma linha no formato indicado antes de importar.', 'aviso')
      return
    }
    const novasLinhas = linhasTexto.map((linhaTexto) => {
      const [numeroSala, diaId, horarioId, codigoMateria, nomeMateria, professorResponsavel] = linhaTexto.split(',').map((v) => v?.trim())
      const sala = salas.find((s) => s.numero === numeroSala)
      const horario = horarios.find((h) => h.id === Number(horarioId)) ?? horarios.find((h) => `${h.inicio}` === horarioId)
      return {
        id: `linha-${Math.random().toString(36).slice(2, 9)}`,
        salaId: sala?.id ?? '',
        diaId: diasSemana.some((d) => d.id === diaId) ? diaId : '',
        horarioId: horario?.id ?? '',
        codigoMateria: codigoMateria ?? '',
        nomeMateria: nomeMateria ?? '',
        professorResponsavel: professorResponsavel ?? '',
      }
    })
    setLinhas(novasLinhas)
    setCsvTexto('')
    mostrarToast(`${novasLinhas.length} linhas importadas — revise antes de publicar.`, 'info')
  }

  const linhasValidas = linhas.filter((l) => l.salaId && l.diaId && l.horarioId && l.codigoMateria && l.nomeMateria && l.professorResponsavel)
  const linhasInvalidas = linhas.length - linhasValidas.length

  async function publicarGrade() {
    setPublicando(true)
    let sucesso = 0
    const erros = []
    for (const linha of linhasValidas) {
      try {
        await reservasApi.criar({
          tipo: 'fixa',
          sala: Number(linha.salaId),
          horario: Number(linha.horarioId),
          dia_semana: linha.diaId,
          codigo_materia: linha.codigoMateria,
          nome_materia: linha.nomeMateria,
          professor_responsavel: linha.professorResponsavel,
        })
        sucesso += 1
      } catch (e) {
        const motivo = e instanceof ApiError ? e.message : 'erro desconhecido'
        erros.push(`${linha.codigoMateria || linha.nomeMateria}: ${motivo}`)
      }
    }
    setPublicando(false)

    if (sucesso > 0) {
      setLinhas((prev) => prev.filter((l) => !linhasValidas.includes(l)))
      if (linhas.filter((l) => !linhasValidas.includes(l)).length === 0) setLinhas([linhaVazia()])
    }
    if (erros.length === 0) {
      mostrarToast(`Grade fixa publicada: ${sucesso} aulas cadastradas para o semestre.`, 'sucesso')
    } else {
      mostrarToast(`${sucesso} aulas cadastradas, ${erros.length} falharam: ${erros[0]}${erros.length > 1 ? ` (+${erros.length - 1})` : ''}`, 'aviso')
    }
  }

  return (
    <AdminLayout secaoAtivaId="grade-fixa">
      <div className="grade-fixa-page">
        {erroLista && <p className="login-erro" role="alert">{erroLista}</p>}
        <div className="card gf-import-card">
          <div className="section-heading">
            <div>
              <h2><UploadCloud size={15} style={{ verticalAlign: '-2px', marginRight: 6 }} />Importar em massa</h2>
              <p>Uma aula por linha: sala, dia, id do horário, código, nome da matéria, professor — separados por vírgula.</p>
            </div>
          </div>
          <textarea
            className="gf-csv-textarea"
            rows={3}
            placeholder={'205,seg,2,ESW202,Engenharia de Software II,Luanna Lobato\n109,ter,8,EDA101,Estrutura de Dados,Thiago Bittar'}
            value={csvTexto}
            onChange={(e) => setCsvTexto(e.target.value)}
          />
          <button className="btn btn-secondary" onClick={importarCsv} disabled={carregando}>Importar linhas</button>
        </div>

        <div className="card gf-table-card">
          <div className="section-heading">
            <div>
              <h2>Aulas a cadastrar</h2>
              <p>{linhasValidas.length} completas {linhasInvalidas > 0 && `· ${linhasInvalidas} incompletas`}</p>
            </div>
            <button className="btn btn-secondary btn-sm" onClick={adicionarLinha}><Plus size={14} /> Adicionar linha</button>
          </div>

          <div className="gf-table-scroll">
            <p className="scroll-hint">Arraste para o lado para ver todas as colunas →</p>
            <table className="gf-table">
              <thead>
                <tr>
                  <th>Sala</th>
                  <th>Dia</th>
                  <th>Horário</th>
                  <th>Código</th>
                  <th>Matéria</th>
                  <th>Professor</th>
                  <th aria-label="Remover"></th>
                </tr>
              </thead>
              <tbody>
                {linhas.map((linha) => (
                  <tr key={linha.id}>
                    <td>
                      <select value={linha.salaId} onChange={(e) => atualizarLinha(linha.id, 'salaId', e.target.value)}>
                        <option value="">Selecione</option>
                        {blocos.map((bloco) => (
                          <optgroup key={bloco.id} label={bloco.nome}>
                            {salas.filter((s) => s.bloco === bloco.id).map((s) => (
                              <option key={s.id} value={s.id}>{s.numero}</option>
                            ))}
                          </optgroup>
                        ))}
                      </select>
                    </td>
                    <td>
                      <select value={linha.diaId} onChange={(e) => atualizarLinha(linha.id, 'diaId', e.target.value)}>
                        <option value="">Selecione</option>
                        {diasSemana.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
                      </select>
                    </td>
                    <td>
                      <select value={linha.horarioId} onChange={(e) => atualizarLinha(linha.id, 'horarioId', e.target.value)}>
                        <option value="">Selecione</option>
                        {horarios.map((h) => <option key={h.id} value={h.id}>{hhmm(h.inicio)}–{hhmm(h.fim)}</option>)}
                      </select>
                    </td>
                    <td><input value={linha.codigoMateria} placeholder="ESW202" onChange={(e) => atualizarLinha(linha.id, 'codigoMateria', e.target.value)} /></td>
                    <td><input value={linha.nomeMateria} placeholder="Nome da matéria" onChange={(e) => atualizarLinha(linha.id, 'nomeMateria', e.target.value)} /></td>
                    <td><input value={linha.professorResponsavel} placeholder="Professor" onChange={(e) => atualizarLinha(linha.id, 'professorResponsavel', e.target.value)} /></td>
                    <td>
                      <button className="btn-danger-ghost as-icon-btn" onClick={() => removerLinha(linha.id)} aria-label="Remover linha"><Trash2 size={14} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="gf-publicar-row">
            <p>Cada linha completa é cadastrada como uma aula fixa recorrente — se a sala/dia/horário já estiver ocupado, aquela linha falha e as demais seguem normalmente.</p>
            <button className="btn btn-primary" onClick={publicarGrade} disabled={linhasValidas.length === 0 || publicando}>
              <Send size={15} /> {publicando ? 'Publicando…' : 'Publicar grade do semestre'}
            </button>
          </div>
        </div>
      </div>
    </AdminLayout>
  )
}
