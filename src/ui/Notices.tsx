import { useEffect, useState } from 'react'
import type { Notice, NoticeKind } from '../api/types'
import { Page, day, go, useApp } from './kit'

/** The words for each kind. Health details are never part of a notice. */
const TEXT: Record<NoticeKind, (name: string, about: string) => string> = {
  join: n => `${n} wants to train with you`, lighter: (n, a) => `${n} chose a lighter day: ${a}`, approval: (n, a) => `${n} asked for a lighter day: ${a}`,
  unwell: n => `${n} was told to rest today. Check in with them.`, skipped: (n, a) => `${n} skipped ${a}`, stopped: (n, a) => `${n} could not finish ${a}`,
  short: (n, a) => `${n} did only part of ${a}`, finished: (n, a) => `${n} finished ${a}`,
  accepted: n => `${n} is now your coach`, program: (n, a) => `${n} made you a new program: ${a}`, program_updated: (n, a) => `${n} updated your program: ${a}`,
  workout_changed: (n, a) => `${n} changed a workout: ${a}`, approved: n => `${n} approved your lighter day`, kept: n => `${n} would like you to keep the plan today. You can still do less.`,
}
const FOR_COACH: NoticeKind[] = ['join', 'lighter', 'approval', 'unwell', 'skipped', 'stopped', 'short', 'finished']
const where = (n: Notice) => (n.kind === 'join' ? 'athletes' : FOR_COACH.includes(n.kind) ? 'athlete-' + n.from : 'today')

export function useNotices(on: boolean) {
  const { api } = useApp()
  const [list, setList] = useState<Notice[]>([])
  useEffect(() => (on ? api.watchNotices(setList) : undefined), [api, on])
  const unread = list.filter(n => !n.read).length
  useEffect(() => { const b = navigator as Navigator & { setAppBadge?: (n: number) => Promise<void> }; void b.setAppBadge?.(unread).catch(() => {}) }, [unread])
  return { list, unread }
}

export const Bell = ({ unread }: { unread: number }) => <button className="bell" aria-label={unread ? `${unread} new notices` : 'Notices'} onClick={() => go('notices')}>
  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 10a6 6 0 0112 0c0 5 2 6.5 2 6.5H4S6 15 6 10zM10 20a2 2 0 004 0" /></svg>
  {unread > 0 && <b>{unread > 9 ? '9+' : unread}</b>}</button>

export function NoticesPage({ list }: { list: Notice[] }) {
  const { api } = useApp()
  // Keep the "new" marks on screen for this visit, even though they are saved as read.
  const [fresh] = useState(() => new Set(list.filter(n => !n.read).map(n => n.id)))
  useEffect(() => { void api.readNotices(list).catch(() => {}) }, [api, list])
  return <Page title="Notices">{list.length ? <div className="list">{list.slice(0, 60).map(n => <button key={n.id} onClick={() => go(where(n))}>
    <span className="grow"><span className={fresh.has(n.id) || !n.read ? 'strong' : ''}>{TEXT[n.kind]?.(n.name, n.about) ?? 'Something changed'}</span><br /><span className="soft small">{day(n.at)}, {new Date(n.at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}</span></span>
    {fresh.has(n.id) && <span className="tag good">New</span>}<span className="chev">›</span></button>)}</div> : <p className="card">News between you and your coach or athletes will show up here.</p>}</Page>
}
