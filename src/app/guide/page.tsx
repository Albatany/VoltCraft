import Link from 'next/link';
import { SHOTS } from '@/assets/guide';
import { PROJECTS } from '@/assets/projects';
import { Bird } from '@/components/albatany/Albatany';
import { Demo } from '@/components/demo/Demo';
import { Page, Part } from '@/components/pages/Page';
import { Pic } from '@/components/pages/Pic';
import { Plan } from '@/components/pages/Plan';
import { Say } from '@/components/pages/Say';
import { Bi } from '@/components/ui/Bi';
import { Icon, type IconName } from '@/components/ui/Icon';
import { SHOW } from '@/lib/guide';
import { BOX } from '@/lib/i18n/box';
import { GUIDE as G } from '@/lib/i18n/guide';
import { LABELS } from '@/lib/i18n/labels';
import { KITS } from '@/lib/sandbox/kits';
import { TEMPLATES } from '@/lib/sandbox/recipes';
import { meta } from '@/lib/seo';

export const metadata = meta('/guide', 'How to use VoltCraft', 'Animated steps for building a first circuit in 3D, wiring a breadboard, combining ready-made projects and tuning a line follower. Panduan bergambar gerak dalam bahasa Indonesia dan Inggris.', ['panduan voltcraft', 'cara memakai simulator arduino', 'arduino simulator guide', 'breadboard tutorial', 'belajar arduino pemula', 'template proyek arduino', 'PID line follower tuning']);

const KEYS = ['smd', 'place', 'solder', 'usb', 'upload', 'break'] as const;
const BUILD = G.devices.steps.map((s, i) => ({ name: LABELS[KEYS[i]], text: s.text }));
const SAVES: IconName[] = ['save', 'share', 'sheet', 'reset'];

export default function Guide() {
  return (
    <Page title={G.title} lead={G.lead} contents={G.toc} stops={G.heads}>
        <Part id="start" name={G.heads.start} text={G.start.text}>
          <Demo id="first" steps={G.start.steps} label={G.demo.first} data={SHOW.first} poster={<Pic {...SHOTS.first} />} />
          <p className="prose quiet"><Bi t={G.demo.hint} /></p>
          <div className="meet"><Bird size={74} /><p className="prose"><Say t={G.start.owl} /></p></div>
          <Link className="btn primary" href="/"><Icon n="bench" /><Bi t={G.start.go} /></Link>
        </Part>

        <Part id="look" name={G.heads.look} text={G.look.text}>
          <Demo id="turn" steps={G.look.steps} label={G.demo.turn} data={SHOW.first} poster={<Pic {...SHOTS.first} />} />
        </Part>

        <Part id="map" name={G.heads.map} text={G.map.text}><Plan /></Part>

        <Part id="breadboard" name={G.heads.breadboard} text={G.breadboard.text}>
          <Demo id="wire" steps={G.breadboard.steps} label={G.demo.wire} data={SHOW.wire} poster={<Pic {...PROJECTS.led} />} />
          <p className="prose"><Say t={G.breadboard.more} /></p>
          <Link className="btn" href="/?part=slab"><Icon n="wire" /><Bi t={G.breadboard.go} /></Link>
        </Part>

        <Part id="projects" name={G.heads.projects} text={G.projects.text}>
          <ul className="projects">{[...TEMPLATES, ...KITS].map((t) => (
            <li key={t.id}><Link href={`/?template=${t.id}`} prefetch={false}><Pic {...PROJECTS[t.id]} /><b><Bi t={t.name} /></b><span><Bi t={t.text} /></span></Link></li>
          ))}</ul>
          <h3><Bi t={G.projects.easy} /></h3>
          <p className="prose"><Say t={G.projects.how} /></p>
          <Demo id="easy" steps={G.projects.steps} label={G.demo.easy} data={SHOW.easy} poster={<Pic {...PROJECTS.park} />} />
          <p className="prose"><Say t={G.projects.then} /></p>
        </Part>

        <Part id="letters" name={G.heads.letters} text={G.letters.text}>
          <Demo id="letters" wide steps={G.letters.steps} label={G.demo.letters} poster={<Pic {...SHOTS.birthday} alt={G.letters.pic} />} />
          <form className="message" action="/" method="get">
            <label className="field"><span><Bi t={BOX.message} /></span><input className="input" name="say" defaultValue="HAPPY BIRTHDAY" maxLength={60} autoComplete="off" required /></label>
            <button type="submit" className="btn primary"><Icon n="break" /><Bi t={BOX.spell} /></button>
          </form>
          <p className="prose"><Say t={G.letters.more} /></p>
        </Part>

        <Part id="devices" name={G.heads.devices} text={G.devices.text}>
          <Demo id="uno" steps={BUILD} label={G.demo.uno} poster={<Pic {...SHOTS.uno} />} />
          <p className="prose"><Say t={G.devices.quick} /></p>
          <Link className="btn" href="/?fig=uno"><Icon n="place" /><Bi t={G.devices.go} /></Link>
        </Part>

        <Part id="arena" name={G.heads.arena} text={G.arena.text}>
          <Demo id="arena" steps={G.arena.steps} label={G.demo.arena} data={SHOW.arena} poster={<Pic {...SHOTS.race} alt={G.arena.pic} />} />
          <p className="prose"><Say t={G.arena.more} /></p>
          <Link className="btn" href="/?fig=arena"><Icon n="play" /><Bi t={G.arena.go} /></Link>
        </Part>

        <Part id="burnt" name={G.heads.burnt} text={G.burnt.text}>
          <Demo id="burnt" steps={G.burnt.steps} label={G.demo.burnt} data={SHOW.burnt} />
          <p className="prose"><Say t={G.burnt.more} /></p>
          <p className="care"><Icon n="warn" /><span><Bi t={G.burnt.safe} /></span></p>
        </Part>

        <Part id="save" name={G.heads.save} text={G.save.text}>
          <dl className="saves">{G.save.items.map((x, i) => <div key={i}><dt><Icon n={SAVES[i]} /><Say t={x.name} /></dt><dd><Bi t={x.text} /></dd></div>)}</dl>
        </Part>

        <Part id="keys" name={G.heads.keys}>
          <p className="prose"><Say t={G.keys.note} /></p>
          <table className="table stack">
            <thead><tr>{G.keys.cols.map((c, i) => <th key={i} scope="col"><Bi t={c} /></th>)}</tr></thead>
            <tbody>{G.keys.rows.map(([name, ...how], i) => <tr key={i}><th scope="row"><Bi t={name} /></th>{how.map((h, k) => <td key={k}><span className="lbl"><Bi t={G.keys.cols[k + 1]} /></span><span><Say t={h} /></span></td>)}</tr>)}</tbody>
          </table>
        </Part>

        <Part id="limits" name={G.heads.limits} text={G.limits.text}>
          <table className="table two"><tbody>{G.limits.rows.map(([a, b], i) => <tr key={i}><th scope="row"><Bi t={a} /></th><td><Say t={b} /></td></tr>)}</tbody></table>
          <p className="prose next"><Say t={G.next} /></p>
        </Part>
    </Page>
  );
}
