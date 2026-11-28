import type { EventoPublico } from '../../lib/tipos'

/** Link do WhatsApp a partir do telefone como foi digitado (assume Brasil quando vem sem o 55). */
export function linkWhatsapp(fone: string): string | null {
  const d = fone.replace(/\D/g, '')
  if (d.length === 10 || d.length === 11) return `https://wa.me/55${d}`
  if ((d.length === 12 || d.length === 13) && d.startsWith('55')) return `https://wa.me/${d}`
  return null
}

/** "Responsável: Nome · telefone · e-mail" do evento. Nada se o evento não tem responsável. */
export function Responsavel({ e, className = '' }: {
  e: Pick<EventoPublico, 'responsavel_nome' | 'responsavel_telefone' | 'responsavel_email'>
  className?: string
}) {
  if (!e.responsavel_nome) return null
  const wa = e.responsavel_telefone ? linkWhatsapp(e.responsavel_telefone) : null
  const link = 'underline decoration-stone-300 underline-offset-2 hover:text-marca-700 hover:decoration-current'
  return (
    <p className={`text-xs text-stone-500 ${className}`}>
      Responsável: <span className="font-medium text-stone-700">{e.responsavel_nome}</span>
      {e.responsavel_telefone && (
        <> · {wa ? <a href={wa} target="_blank" rel="noopener noreferrer" className={link} title="Abrir no WhatsApp">{e.responsavel_telefone}</a> : e.responsavel_telefone}</>
      )}
      {e.responsavel_email && <> · <a href={`mailto:${e.responsavel_email}`} className={`${link} break-words`}>{e.responsavel_email}</a></>}
    </p>
  )
}
