import { useEffect, useState } from 'react';
import { contentEntrances, coverEntrances, entranceEasings, homeEntryPreviewDefinition, originalPageMotion, pageMotionDefaults } from '../../config/pageMotion';
import { getHomeEntryPreview } from '../../../utils/home-entry-preview';
import useReducedMotion from '../../hooks/useReducedMotion';

// Temporary review UI. Native GET submission performs a real page load, with
// the chosen fields available to the pre-paint script even if storage is blocked.
export default function HomeEntryPreview() {
  const [settings, setSettings] = useState(null);
  const reducedMotion = useReducedMotion();
  useEffect(() => { setSettings({ ...getHomeEntryPreview() }); }, []);
  const update = (key, value) => setSettings(previous => ({ ...previous, [key]: value }));
  const name = key => `${homeEntryPreviewDefinition.queryPrefix}${key}`;
  const label = (options, value) => options.find(option => option.value === value)?.label;
  return (
    <section className="home-entry-preview" aria-labelledby="home-entry-preview-title">
      <p className="home-entry-preview__eyebrow">Temporary preview</p>
      <h2 id="home-entry-preview-title">Try an entrance pair</h2>
      <p>Choose the content motion and cover reveal, then reload to compare. Your selection stays selected.</p>
      {reducedMotion && <p className="home-entry-preview__notice" role="status">Reduced motion is enabled, so entrance animations are skipped.</p>}
      {settings && <form action="/" method="get">
        {[
          { key: 'content', title: 'Content', options: contentEntrances },
          { key: 'cover', title: 'Cover', options: coverEntrances },
        ].map(({ key, title, options }) => <fieldset key={key}>
          <legend>{title}</legend>
          <label htmlFor={`entry-${key}`}>{title} animation</label>
          <select id={`entry-${key}`} name={name(key)} value={settings[key]} onChange={event => update(key, event.target.value)}>
            {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
          <label htmlFor={`entry-${key}-duration`}>{title} duration (ms)</label>
          <input id={`entry-${key}-duration`} name={name(`${key}Duration`)} type="number" min="100" max="3000" step="50" required
            value={settings[`${key}Duration`]} onChange={event => update(`${key}Duration`, event.target.value)} />
          <label htmlFor={`entry-${key}-easing`}>{title} easing</label>
          <select id={`entry-${key}-easing`} name={name(`${key}Easing`)} value={settings[`${key}Easing`]} onChange={event => update(`${key}Easing`, event.target.value)}>
            {entranceEasings.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </fieldset>)}
        <div className="home-entry-preview__actions">
          <button className="home-entry-preview__apply" type="submit">Apply &amp; reload</button>
          <button type="submit" name={name('reset')} value="recommended" formNoValidate>Try recommendation</button>
          <button type="submit" name={name('reset')} value="1" formNoValidate>Restore original</button>
        </div>
        <p className="home-entry-preview__original">Recommended: {label(contentEntrances, pageMotionDefaults.content)} ({pageMotionDefaults.contentDuration} ms, {label(entranceEasings, pageMotionDefaults.contentEasing)}) + {pageMotionDefaults.cover === 'none' ? 'No cover' : label(coverEntrances, pageMotionDefaults.cover)}.<br />
          Original: Fade up ({originalPageMotion.contentDuration} ms) + Top to bottom ({originalPageMotion.coverDuration} ms).</p>
      </form>}
    </section>
  );
}
