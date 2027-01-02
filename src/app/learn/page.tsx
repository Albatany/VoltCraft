import Link from 'next/link';
import { Find } from '@/components/pages/Find';
import { Ld } from '@/components/pages/Ld';
import { Page, Part } from '@/components/pages/Page';
import { Resistor } from '@/components/pages/Resistor';
import { Say } from '@/components/pages/Say';
import { Thumb } from '@/components/sandbox/Thumb';
import { Bi } from '@/components/ui/Bi';
import { DEVICES, metaOf } from '@/lib/curriculum/meta';
import { CAT_NAMES } from '@/lib/i18n/box';
import { LAB } from '@/lib/i18n/labs';
import { LEARN as K, type Row } from '@/lib/i18n/learn';
import { fill, L, type L10n } from '@/lib/i18n/types';
import { BAND_HEX, BANDS, times, TOLERANCE, type Band } from '@/lib/physics/resistor';
import { label } from '@/lib/sandbox/board';
import { CATS, KINDS } from '@/lib/sandbox/catalog';
import { COURSE, meta } from '@/lib/seo';

export const metadata = meta('/learn', 'Electronics and robotics reference', `Resistor colour codes, Ohm and Kirchhoff formulas, Arduino Uno and ESP32-S3 pins, and ${KINDS.length} parts you can put on the table and test. Referensi elektronika dan robotika berbahasa Indonesia.`, ['kode warna resistor', 'resistor color code', 'hukum Ohm', 'hukum Kirchhoff', 'Arduino vs ESP32-S3', 'komponen elektronika', 'rumus elektronika', 'voltage divider', 'PWM']);

const BINS = CATS.map((c) => [c, KINDS.filter((k) => k.cat === c)] as const);
const comma = (s: string): L10n => L(s.replace('.', ','), s);
const big = ({ id, en }: L10n): L10n => ({ id: id[0].toUpperCase() + id.slice(1), en: en[0].toUpperCase() + en.slice(1) });
const CODE: Band[] = ['brown', 'green', 'red', 'gold'];
/** The worked example, drawn: brown, green, red, gold. */
const Example = () => (
  <figure className="reading">
    <Resistor bands={CODE} says={CODE.map((b, i) => (i < 2 ? String(BANDS.indexOf(b)) : i === 2 ? times(b) : `±${TOLERANCE[b]}%`))} by="reading-h" />
    <figcaption id="reading-h"><Bi t={K.bands.proof} /></figcaption>
  </figure>
);
const Open = ({ fig }: { fig: Row['fig'] }) => <Link href={`/?fig=${fig}`} prefetch={false}><Bi t={fill(K.open, { name: metaOf(fig).name })} /></Link>;

export default function Learn() {
  return (
    <Page title={K.title} lead={K.lead} contents={K.toc} stops={K.heads} tools={<Find />}>
      <Ld data={COURSE} />
      <Part id="kinds" name={K.heads.kinds} text={K.kinds.text}>
        {(['passive', 'active'] as const).map((g) => (
          <div key={g} data-group="">
            <h3><Bi t={K.kinds[g]} /></h3>
            <table className="table stack">
              <thead><tr>{K.kinds.cols.map((c, i) => <th key={i} scope="col"><Bi t={c} /></th>)}</tr></thead>
              <tbody>{K.kinds.rows[g].map((r: Row, i) => (
                <tr key={i} data-find="">
                  <th scope="row"><Link href={r.part ? `/?part=${r.part}` : `/?fig=${r.fig}`} prefetch={false}><Bi t={r.name} /></Link></th>
                  {[r.job, r.care].map((t, k) => <td key={k}><span className="lbl"><Bi t={K.kinds.cols[k + 1]} /></span><span><Bi t={t} /></span></td>)}
                </tr>
              ))}</tbody>
            </table>
          </div>
        ))}
      </Part>

      <Part id="bands" name={K.heads.bands} text={K.bands.text}>
        <div className="twin">
          <Example />
          <table className="table band-table">
            <thead><tr>{K.bands.cols.map((c, i) => <th key={i} scope="col"><Bi t={c} /></th>)}</tr></thead>
            <tbody>{BANDS.map((b, i) => (
              <tr key={b} data-find=""><th scope="row"><i style={{ background: BAND_HEX[b] }} /><Bi t={big(LAB.hues[b])} /></th><td>{i < 10 ? i : ''}</td><td><Bi t={comma(times(b))} /></td><td>{TOLERANCE[b] === undefined ? '' : <Bi t={comma(`±${TOLERANCE[b]}%`)} />}</td></tr>
            ))}</tbody>
          </table>
        </div>
      </Part>

      <Part id="laws" name={K.heads.laws}>
        <ul className="laws">{K.laws.map((l) => (
          <li key={l.id} id={l.id} data-find=""><h3><Bi t={l.name} /></h3><p className="sum"><Bi t={l.sum} /></p><p><Say t={l.text} /></p><p><Say t={l.proof} /></p><Open fig={l.fig} /></li>
        ))}</ul>
      </Part>

      <Part id="boards" name={K.heads.boards} text={K.boards.text}>
        <table className="table stack">
          <thead><tr>{K.boards.cols.map((c, i) => <th key={i} scope="col"><Bi t={c} /></th>)}</tr></thead>
          <tbody>{K.boards.rows.map(([name, ...v], i) => <tr key={i} data-find=""><th scope="row"><Bi t={name} /></th>{v.map((t, k) => <td key={k}><span className="lbl"><Bi t={K.boards.cols[k + 1]} /></span><span><Bi t={t} /></span></td>)}</tr>)}</tbody>
        </table>
        <p className="quiet"><Say t={K.boards.from} /></p>
      </Part>

      <Part id="parts" name={K.heads.parts} text={K.parts.text}>
        <div className="bins">{BINS.map(([c, kinds]) => (
          <div key={c} data-group="">
            <h3><Bi t={CAT_NAMES[c]} /></h3>
            <ul className="kind-list">{kinds.map((k) => (
              <li key={k.id} data-find=""><Link href={`/?part=${k.id}`} prefetch={false}>
                <Thumb id={k.id} /><b><Bi t={k.name} /></b><span><Bi t={k.text} /></span>
                {k.legs.length > 2 && k.legs.length < 9 && <span className="kind-legs"><Bi t={K.legs} /> {k.legs.map(label).join(', ')}</span>}
              </Link></li>
            ))}</ul>
          </div>
        ))}</div>
      </Part>

      <Part id="figures" name={K.heads.figures} text={K.figures.text}>
        <ol className="plates">{DEVICES.map((m) => (
          <li key={m.id} data-find=""><Link href={`/?fig=${m.id}`} prefetch={false}><b className="no">{m.no}</b><b><Bi t={m.name} /></b><span className="track"><Bi t={m.track} /></span><span><Bi t={m.blurb} /></span></Link></li>
        ))}</ol>
      </Part>
    </Page>
  );
}
