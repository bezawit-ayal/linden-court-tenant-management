import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { categories, floors, filterTenants } from './data.js';
import { tenantPhotos } from './tenant-photos.js';
import { request } from './api.js';
import './style.css';

const links = [['manage', 'Management'], ['directory', 'Directory'], ['home', 'About'], ['advertising', 'Advertising'], ['contact', 'Leasing'], ['feedback', 'Feedback']];
const emptyTenant = {name: '', category: categories[0], floor: floors[0], unit: '', description: ''};

function useRoute() {
  const read = () => location.hash.slice(1) || 'home';
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const change = () => { setRoute(read()); window.scrollTo(0, 0); document.getElementById('main')?.focus(); };
    window.addEventListener('hashchange', change);
    return () => window.removeEventListener('hashchange', change);
  }, []);
  return route;
}

function decodeRouteValue(value) {
  if (!value) return undefined;
  try { return decodeURIComponent(value); } catch { return undefined; }
}

function App() {
  const route = useRoute();
  const [page, routeValue] = route.split('/');
  const id = decodeRouteValue(routeValue);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [pending, setPending] = useState(false);
  const inFlight = useRef(false);
  const management = page === 'manage';

  useEffect(() => {
    let active = true;
    setData(null);
    setError('');
    const submissions = management ? request('/submissions') : Promise.resolve([]);
    Promise.all([request(management ? '/management/tenants' : '/tenants'), submissions]).then(([tenants, submissions]) => {
      if (active) setData({ tenants, submissions });
    }).catch(error => {
      if (active) setError(error.message);
    });
    return () => { active = false; };
  }, [management, loadAttempt]);
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    const closeMenu = event => {
      if (event.key === 'Escape' && menu) {
        setMenu(false);
        document.querySelector('.menu')?.focus();
      }
    };
    window.addEventListener('keydown', closeMenu);
    return () => window.removeEventListener('keydown', closeMenu);
  }, [menu]);

  async function mutate(path, method, body, update = current => current) {
    if (inFlight.current) return false;
    inFlight.current = true;
    setPending(true);
    setError('');
    try {
      const result = await request(path, method, body);
      setData(current => current ? update(current, result) : current);
      return true;
    } catch (error) {
      setError(error.message);
      return false;
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }

  const tenant = data?.tenants.find(item => item.id === id);
  return <>
    <a className="skip" href="#main" onClick={event => {event.preventDefault(); document.getElementById('main').focus();}}>Skip to content</a>
    <header className="site-header"><div className="wrap header-inner">
      <a className="brand" href="#home" onClick={() => setMenu(false)}><span className="brand-mark" aria-hidden="true">▥</span><span>LINDEN COURT<small>BUSINESS CENTRE</small></span></a>
      <button className="menu secondary" onClick={() => setMenu(!menu)} aria-expanded={menu} aria-controls="navigation">Menu</button>
      <nav id="navigation" className={menu ? 'open' : ''} aria-label="Main navigation">{links.map(([path, label]) => <a key={path} href={path === 'contact' ? '#contact/leasing' : '#' + path} onClick={() => setMenu(false)} aria-current={path === page || (path === 'directory' && page === 'tenant') ? 'page' : undefined}>{label}</a>)}</nav>
    </div></header>
    {error && <div className="alert" role="alert">{error} {!data && <button onClick={() => setLoadAttempt(value => value + 1)}>Retry</button>}</div>}
    <main id="main" tabIndex={-1}>
      {!data && !error && <p className="wrap loading-state" role="status">Loading Linden Court…</p>}
      {data && <>
      {page === 'home' && <Home tenants={data.tenants}/>}
      {page === 'advertising' && <Advertising/>}
      {page === 'directory' && <Directory tenants={data.tenants} filter={id}/>}
      {page === 'tenant' && (tenant ? <Profile tenant={tenant}/> : <Page kicker="Directory" title="Tenant unavailable"><a href="#directory">Back to directory</a></Page>)}
      {(page === 'contact' || page === 'feedback') && <PublicForm key={route} kind={page} inquiry={id} pending={pending} onSubmit={submission => mutate('/submissions', 'POST', submission)}/>}
      {page === 'manage' && <Dashboard data={data} mutate={mutate} pending={pending}/>}
      {!['home','directory','tenant','advertising','contact','feedback','manage'].includes(page) && <Page kicker="Linden Court Business Centre" title="Page unavailable"><a href="#home">Return home</a></Page>}
      </>}
    </main>
    <footer><div className="wrap footer-inner"><div><strong>Linden Court Business Centre</strong></div><a href="#contact">Get in touch <span aria-hidden="true">↗</span></a></div></footer>
  </>;
}

function Page({kicker, title, intro, children}) {
  return <section className="wrap page"><div className="page-heading"><p className="eyebrow">{kicker}</p><h1>{title}</h1>{intro && <p className="intro">{intro}</p>}</div>{children}</section>;
}

const photos = {
  atrium: {
    url: 'https://images.unsplash.com/photo-1778034758869-75d25cd6e737?auto=format&fit=crop&w=1440&q=82',
    alt: 'Curved balconies and escalators in a shopping atrium',
  },
  cafe: {
    url: 'https://images.unsplash.com/photo-1768051424304-e1f2422c3356?auto=format&fit=crop&w=900&q=80',
    alt: 'A warmly lit café with tables and seating',
  },
};

function ReferencePhoto({photo, eager = false}) {
  const [failed, setFailed] = useState(false);
  return <figure className="reference-photo">
    {failed ? <div className="photo-fallback">Photo unavailable</div> :
      <img src={photo.url} alt={photo.alt} width="1200" height="800" loading={eager ? 'eager' : 'lazy'}
        onError={() => setFailed(true)}/>}
  </figure>;
}

function Home({tenants}) {
  const floorPhotos = [photos.atrium, tenantPhotos.Fitness, tenantPhotos.Workspace];

  return <div className="about-page">
    <section className="about-hero" aria-labelledby="about-title">
      <div className="wrap photo-split">
        <div>
          <h1 id="about-title">Linden Court Business Centre</h1>
          <p className="intro">Stop for coffee, shop for essentials, book a service, or meet with your team. Find each business and its unit in the directory.</p>
          <a className="button warm" href="#directory">Find a business <span aria-hidden="true">↗</span></a>
        </div>
        <ReferencePhoto photo={photos.atrium} eager/>
      </div>
    </section>

    <div className="wrap about-content">
      <section className="about-overview" aria-labelledby="visit-heading">
        <div>
          <h2 id="visit-heading">Plan your visit</h2>
          <p>Linden Court brings shops, food and drink, health services, fitness studios and workspaces together on three floors. Check the directory before you arrive for the unit number and floor of the business you’re visiting.</p>
        </div>
        <div className="about-hours">
          <h3>Visitor hours</h3>
          <p>Monday–Saturday<br/><strong>9:00 AM–7:00 PM</strong></p>
          <a href="#contact">Ask the building manager <span aria-hidden="true">↗</span></a>
        </div>
      </section>

      <section className="about-section" aria-labelledby="floor-heading">
        <h2 id="floor-heading">Find your floor</h2>
        <div className="about-floor-grid">
          {floors.map((floor, index) => {
            const floorCategories = [...new Set(tenants.filter(tenant => tenant.floor === floor).map(tenant => tenant.category))];
            return <article className="about-floor" key={floor}>
              <ReferencePhoto photo={floorPhotos[index]}/>
              <div className="about-floor-body">
                <h3>{floor}</h3>
                <p>{floorCategories.join(' · ') || 'No businesses currently listed'}</p>
                <a href={'#directory/' + encodeURIComponent('floor:' + floor)}>View businesses on this floor <span aria-hidden="true">↗</span></a>
              </div>
            </article>;
          })}
        </div>
      </section>

      <section className="about-section" aria-labelledby="categories-heading">
        <h2 id="categories-heading">Browse by business type</h2>
        <div className="about-category-links">{categories.map(category => <a key={category}
          href={'#directory/' + encodeURIComponent(category)}>{category}<span aria-hidden="true">↗</span></a>)}</div>
      </section>

      <section className="about-section" aria-labelledby="business-heading">
        <h2 id="business-heading">For businesses</h2>
        <div className="about-business-grid">
          <article>
            <h3>Lease a space</h3>
            <p>Tell the building manager what type of business you run, how much space you need, and when you’d like to move in.</p>
            <a className="button" href="#contact/leasing">Send a leasing inquiry</a>
          </article>
          <article>
            <h3>Advertise in the lobby</h3>
            <p>Use the lobby screen to promote an offer, event or launch. Check the video requirements and compare campaign lengths.</p>
            <a className="button secondary" href="#advertising">View advertising packages</a>
          </article>
        </div>
      </section>

      <section className="about-section about-contact" aria-labelledby="building-contact-heading">
        <div><h2 id="building-contact-heading">Contact Linden Court</h2>
          <p>Ask a question about the building or tell the manager about your visit.</p></div>
        <div className="actions"><a className="button" href="#contact">Contact the building manager</a>
          <a className="button secondary" href="#feedback">Share feedback</a></div>
      </section>
    </div>
  </div>;
}

const advertisingPackages = [
  { id: 'week', name: '7 days', days: 7, price: '12,500' },
  { id: 'month', name: '30 days', days: 30, price: '38,000' },
  { id: 'quarter', name: '90 days', days: 90, price: '92,000' },
];
const dailyPlays = 24;

function Advertising() {
  return <div className="advertising-page">
    <section className="directory-hero advertising-hero" aria-labelledby="advertising-title"
      style={{'--directory-photo': 'url("' + photos.atrium.url + '")'}}>
      <div className="wrap directory-hero-inner">
        <div>
          <p className="eyebrow">Linden Court</p>
          <h1 id="advertising-title">On-site advertising</h1>
          <p>Promote a launch, offer or event on the digital display in the main lobby.</p>
          <a className="button warm" href="#contact/advertising">Ask about advertising <span aria-hidden="true">↗</span></a>
        </div>
      </div>
    </section>

    <div className="wrap advertising-content">
      <section className="advertising-specs" aria-labelledby="display-heading">
        <h2 id="display-heading">Display specifications</h2>
        <dl className="centre-facts">
          <div><dt>Screen</dt><dd>75-inch landscape display</dd></div>
          <div><dt>Video format</dt><dd>1920 × 1080 MP4, no audio</dd></div>
          <div><dt>Duration and frequency</dt><dd>15 seconds · {dailyPlays} scheduled plays per day</dd></div>
        </dl>
      </section>

      <section className="advertising-section" aria-labelledby="packages-heading">
        <h2 id="packages-heading">Advertising packages</h2>
        <p className="advertising-rate-note">Illustrative rates. Request a quote to confirm pricing and availability.</p>
        <div className="advertising-plans">
          {advertisingPackages.map(plan => <article className="advertising-plan" key={plan.id}>
            <h3>{plan.name}</h3>
            <p className="plan-price"><span>ETB</span> {plan.price}</p>
            <p className="plan-plays"><strong>{(plan.days * dailyPlays).toLocaleString('en')}</strong> scheduled plays</p>
            <a className="button secondary" href={'#contact/advertising-' + plan.id}>Ask about this package <span aria-hidden="true">↗</span></a>
          </article>)}
        </div>
      </section>

      <section className="advertising-section advertising-booking" aria-labelledby="booking-heading">
        <h2 id="booking-heading">How to book</h2>
        <ol className="campaign-steps">
          <li><strong>Send an inquiry</strong><p>Include your preferred dates and campaign goals.</p></li>
          <li><strong>Confirm the schedule</strong><p>The building manager reviews availability and provides a quote.</p></li>
          <li><strong>Send your artwork</strong><p>After the schedule is agreed, provide a 15-second MP4 for review.</p></li>
        </ol>
      </section>
    </div>
  </div>;
}

function Directory({tenants, filter = ''}) {
  const floor = filter.startsWith('floor:') ? filter.slice(6) : '';
  return <DirectoryResults key={filter} tenants={tenants}
    initialCategory={categories.includes(filter) ? filter : ''}
    initialFloor={floors.includes(floor) ? floor : ''}/>;
}

function TenantPhoto({photo, decorative = false}) {
  const [failed, setFailed] = useState(false);
  if (!photo) return null;
  return <div className="tenant-photo">
    {failed ? <span className="photo-fallback">Photo unavailable</span> :
      <img src={photo.url} alt={decorative ? "" : photo.alt} width="900" height="506" loading="lazy"
        onError={() => setFailed(true)}/>}
  </div>;
}

function DirectoryResults({tenants, initialCategory, initialFloor}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState(initialCategory);
  const [floor, setFloor] = useState(initialFloor);
  const results = filterTenants(tenants, query, category, floor);
  const filtered = Boolean(query || category || floor);

  function clearFilters() {
    setQuery('');
    setCategory('');
    setFloor('');
  }

  return <div className="directory">
    <section className="directory-hero" aria-labelledby="directory-title"
      style={{'--directory-photo': 'url("' + photos.atrium.url + '")'}}>
      <div className="wrap directory-hero-inner">
        <div>
          <p className="eyebrow">Linden Court Business Centre</p>
          <h1 id="directory-title">Tenant directory</h1>
          <p>Find a business by name, category or floor.</p>
        </div>
      </div>
    </section>

    <section className="wrap directory-body" aria-label="Browse tenants">
      <div className="directory-controls">
        <div className="directory-search-row">
          <label>Search tenants
            <input type="search" value={query} onChange={event => setQuery(event.target.value)}
              placeholder="e.g. bakery, Pilates or G01"/>
          </label>
          <label>Floor
            <select value={floor} onChange={event => setFloor(event.target.value)}>
              <option value="">All floors</option>
              {floors.map(value => <option key={value}>{value}</option>)}
            </select>
          </label>
        </div>
        <div className="directory-chips" role="group" aria-label="Filter by category">
          {['', ...categories].map(value => <button key={value} type="button" className="directory-chip"
            aria-pressed={category === value} onClick={() => setCategory(value)}>{value || 'All categories'}</button>)}
        </div>
      </div>

      <div className="directory-results-head">
        <div>
          <h2>{category || 'All tenants'}</h2>
          <p className="results" role="status">{results.length} {results.length === 1 ? 'listing' : 'listings'}</p>
        </div>
        {filtered && <button className="secondary" type="button" onClick={clearFilters}>Clear filters</button>}
      </div>

      {results.length ? <div className="directory-grid">
        {results.map(item => <article key={item.id}>
          <a className="directory-listing" href={'#tenant/' + item.id}>
            <TenantPhoto key={item.category} photo={tenantPhotos[item.category]}/>
            <div className="listing-meta"><span>{item.category}</span><span>Unit {item.unit}</span></div>
            <h3>{item.name}</h3>
            <span className="listing-floor">{item.floor}</span>
            <p>{item.description}</p>
            <span className="listing-open">View profile <span aria-hidden="true">↗</span></span>
          </a>
        </article>)}
      </div> : <div className="panel directory-empty">
        <h3>{filtered ? 'No matching tenants' : 'No tenant listings yet'}</h3>
        <p>{filtered ? 'Try another search or clear the filters to see all listings.' : 'There are no tenants listed yet.'}</p>
        {filtered && <button type="button" onClick={clearFilters}>Show all tenants</button>}
      </div>}
    </section>
  </div>;
}

function Profile({tenant}) {
  const photo = tenantPhotos[tenant.category];
  return <Page kicker={tenant.category} title={tenant.name} intro={tenant.description}>
    {photo && <figure className="tenant-profile-photo">
      <TenantPhoto key={tenant.category} photo={photo}/>
    </figure>}
    <div className="panel profile"><div><span className="eyebrow">Location</span><h2>{tenant.floor}</h2><p>Unit {tenant.unit}</p></div><div className="actions"><a className="button secondary" href="#directory">Back to directory</a><a className="button" href="#contact/leasing">Ask about leasing</a></div></div>
  </Page>;
}

function readFields(form) {
  return Object.fromEntries(Array.from(new FormData(form), ([key, value]) => [key, value.trim()]));
}

function PublicForm({kind, inquiry, onSubmit, pending}) {
  const feedback = kind === 'feedback';
  const plan = advertisingPackages.find(item => inquiry === 'advertising-' + item.id);
  const advertising = inquiry === 'advertising' || Boolean(plan);
  const initialType = advertising ? 'Advertising' : inquiry === 'leasing' ? 'Leasing' : 'General inquiry';
  const [type, setType] = useState(initialType);
  const [saved, setSaved] = useState(false);
  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = readFields(form);
    if (!values.name.trim() || !values.message.trim()) return;
    const message = plan && type === 'Advertising' ? 'Package: ' + plan.name + '\n\n' + values.message : values.message;
    if (await onSubmit({...values, message, type: feedback ? 'Feedback' : type})) {
      form.reset();
      setType(initialType);
      setSaved(true);
    }
  }
  return <Page kicker="Linden Court" title={feedback ? 'Share feedback' : 'Contact Linden Court'} intro={feedback ? 'Tell us about your visit.' : 'Ask about leasing, advertising, or the business centre.'}>
    <div className="form-layout contact-layout"><form className="panel stack" onSubmit={submit} onChange={() => setSaved(false)}>
      {!feedback && <label>Inquiry type<select name="type" value={type} onChange={event => setType(event.target.value)}><option>General inquiry</option><option>Leasing</option><option>Advertising</option></select></label>}
      {plan && type === 'Advertising' && <p>Selected package <strong>{plan.name}</strong></p>}
      <label>Name<input name="name" required maxLength={100} pattern={'.*\\S.*'} /></label>
      <label>{feedback ? 'Email (optional)' : 'Email'}<input name="email" type="email" required={!feedback} maxLength={150}/></label>
      {feedback && <label>Experience rating<select name="rating" required defaultValue=""><option value="" disabled>Select rating</option>{[5,4,3,2,1].map(score => <option key={score} value={score}>{score} / 5</option>)}</select></label>}
      <label>{feedback ? 'Feedback' : 'Message'}<textarea name="message" rows={5} required maxLength={plan && type === 'Advertising' ? 1450 : 1500} onInput={event => event.currentTarget.setCustomValidity(event.currentTarget.value && !event.currentTarget.value.trim() ? 'Enter a message.' : '')}/></label>
      <button type="submit" disabled={pending}>Submit {feedback ? 'feedback' : 'inquiry'}</button>
      {saved && <p className="success" role="status">Your submission has been received.</p>}
    </form></div>
  </Page>;
}

function Dashboard({data, mutate, pending}) {
  const [tab, setTab] = useState('tenants');
  const [editor, setEditor] = useState(null);
  const [notice, setNotice] = useState('');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const visibleSubmissions = statusFilter ? data.submissions.filter(item => item.status === statusFilter) : data.submissions;
  const [tenantFloor, setTenantFloor] = useState('');
  const visibleTenants = filterTenants(data.tenants, query, '', tenantFloor);
  async function saveTenant(event) {
    event.preventDefault();
    const fields = readFields(event.currentTarget);
    if (!fields.name || !fields.unit || !fields.description) {setNotice('Enter a name, unit and description.'); return;}
    const editing = Boolean(editor.id);
    const saved = await mutate(editing ? '/tenants/' + editor.id : '/tenants', editing ? 'PUT' : 'POST', fields, (current, item) => ({
      ...current,
      tenants: editing ? current.tenants.map(tenant => tenant.id === item.id ? item : tenant) : [...current.tenants, item],
    }));
    if (saved) {setEditor(null); setNotice('Tenant saved.');}
  }
  async function removeTenant(tenant) {
    if (window.confirm('Delete the listing for ' + tenant.name + '?') &&
      await mutate('/tenants/' + tenant.id, 'DELETE', undefined, current => ({
        ...current, tenants: current.tenants.filter(item => item.id !== tenant.id),
      }))) {
      if (editor?.id === tenant.id) setEditor(null);
      setNotice('Tenant deleted.');
    }
  }
  const photo = tenantPhotos.Workspace;
  return <div className="management">
    <section className="directory-hero management-hero" aria-labelledby="management-title"
      style={{'--directory-photo': 'url("' + photo.url + '")'}}>
      <div className="wrap directory-hero-inner">
        <div>
          <p className="eyebrow">Linden Court</p>
          <h1 id="management-title">Tenant management</h1>
          <p>Manage listings and review requests.</p>
          <a className="button warm" href="#directory">View public directory <span aria-hidden="true">↗</span></a>
        </div>
      </div>
    </section>
    <div className="wrap management-body">
    <div className="dashboard-summary" role="group" aria-label="Dashboard shortcuts">
      <button className="panel metric" aria-pressed={tab === 'tenants'} onClick={() => setTab('tenants')}><strong>{data.tenants.length}</strong><span>Tenants</span><span className="metric-arrow" aria-hidden="true">↗</span></button>
      <button className="panel metric" aria-pressed={tab === 'submissions' && statusFilter === ''} onClick={() => {setStatusFilter(''); setTab('submissions');}}><strong>{data.submissions.length}</strong><span>All submissions</span><span className="metric-arrow" aria-hidden="true">↗</span></button>
      <button className="panel metric" aria-pressed={tab === 'submissions' && statusFilter === 'New'} onClick={() => {setStatusFilter('New'); setTab('submissions');}}><strong>{data.submissions.filter(item => item.status === 'New').length}</strong><span>New submissions</span><span className="metric-arrow" aria-hidden="true">↗</span></button>
    </div>
    <section className="management-workspace" aria-label="Tenant management workspace">
    <div className="actions dashboard-tabs"><button aria-pressed={tab === 'tenants'} className={tab === 'tenants' ? '' : 'secondary'} onClick={() => setTab('tenants')}>Tenants</button><button aria-pressed={tab === 'submissions'} className={tab === 'submissions' ? '' : 'secondary'} onClick={() => {setStatusFilter(''); setTab('submissions');}}>Submissions</button></div>
    <p className="results" role="status">{notice}</p>
    {tab === 'tenants' ? <>
      <div className="section-bar"><h2>Tenants</h2><button onClick={() => {setEditor({...emptyTenant}); setNotice('');}}>Add tenant</button></div>
      <div className="directory-search-row management-controls">
      <label>Search tenants
        <input type="search" placeholder="Name, category or unit" value={query} onChange={event => setQuery(event.target.value)}/>
      </label>
      <label>Floor<select value={tenantFloor} onChange={event => setTenantFloor(event.target.value)}>
        <option value="">All floors</option>
        {floors.map(floor => <option key={floor}>{floor}</option>)}
      </select></label>
      </div>
      <p className="results" role="status">{visibleTenants.length} of {data.tenants.length} tenants</p>
      {editor && <form className="panel stack editor" key={editor.id || 'new'} onSubmit={saveTenant}>
        <h3>{editor.id ? 'Edit tenant' : 'New tenant'}</h3>
        <label>Name<input autoFocus name="name" defaultValue={editor.name} required maxLength={100}/></label>
        <label>Category<select name="category" defaultValue={editor.category}>{categories.map(value => <option key={value}>{value}</option>)}</select></label>
        <label>Floor<select name="floor" defaultValue={editor.floor}>{floors.map(value => <option key={value}>{value}</option>)}</select></label>
        <label>Unit<input name="unit" defaultValue={editor.unit} required maxLength={30}/></label>
        <label>Description<textarea name="description" rows={4} defaultValue={editor.description} required maxLength={500}/></label>
        <fieldset className="stack">
          <legend>Private management details</legend>
          <label>Contact name<input name="contactName" defaultValue={editor.contactName} maxLength={100}/></label>
          <label>Contact email<input name="contactEmail" type="email" defaultValue={editor.contactEmail} maxLength={150}/></label>
          <label>Contact phone<input name="contactPhone" type="tel" defaultValue={editor.contactPhone} maxLength={40}/></label>
          <label>Lease status<select name="leaseStatus" defaultValue={editor.leaseStatus || ''}>
            <option value="">Unspecified</option><option>Active</option><option>Pending</option><option>Ended</option>
          </select></label>
          <label>Lease end date<input name="leaseEnd" type="date" defaultValue={editor.leaseEnd}/></label>
          <label>Internal notes<textarea name="notes" rows={3} defaultValue={editor.notes} maxLength={1000}/></label>
        </fieldset>
        <div className="actions"><button type="submit" disabled={pending}>Save tenant</button><button type="button" className="secondary" onClick={() => setEditor(null)}>Cancel</button></div>
      </form>}
      <ul className="record-list">{visibleTenants.map(item => <li key={item.id}>
        <div className="record-identity">
          <TenantPhoto key={item.category} photo={tenantPhotos[item.category]} decorative/>
          <div>
            <a className="record-name" href={'#tenant/' + item.id}>{item.name}</a>
            <p><span className="record-category">{item.category}</span><span>{item.floor} · Unit {item.unit}</span></p>
            {(item.contactName || item.contactEmail || item.contactPhone || item.leaseStatus || item.leaseEnd) && <p>
              {[item.contactName || item.contactEmail || item.contactPhone, item.leaseStatus, item.leaseEnd && 'Lease ends ' + item.leaseEnd].filter(Boolean).join(' · ')}
            </p>}
          </div>
        </div>
        <div className="actions">
          <button className="secondary" aria-label={'Edit ' + item.name} onClick={() => {setEditor(item); setNotice('');}}>Edit</button>
          <button disabled={pending} className="secondary danger" aria-label={'Delete ' + item.name} onClick={() => removeTenant(item)}>Delete</button>
        </div>
      </li>)}</ul>
      {!visibleTenants.length && <div className="panel management-empty"><p>{data.tenants.length ? "No tenants match these filters." : "Add a tenant to populate the directory."}</p>{data.tenants.length > 0 && <button className="secondary" onClick={() => {setQuery(""); setTenantFloor("");}}>Clear filters</button>}</div>}
    </> : <>
      <div className="section-bar"><h2>Submissions</h2>
        <label>Filter by status<select value={statusFilter} onChange={event => setStatusFilter(event.target.value)}>
          <option value="">All statuses</option><option>New</option><option>Reviewed</option><option>Closed</option>
        </select></label>
      </div>
      {data.submissions.length > 0 && !visibleSubmissions.length && <p className="panel">No submissions match this status.</p>}
      {!data.submissions.length && <p className="panel">No submissions yet.</p>}
      <div className="cards submission-cards">{visibleSubmissions.map(item => <article className="card" key={item.id}>
        <span className="tag">{item.type}</span><h3>{item.name}</h3>{item.email && <p>{item.email}</p>}
        <p><time dateTime={item.created}>{new Date(item.created).toLocaleString()}</time>{item.rating && ' · ' + item.rating + ' / 5'}</p>
        <p className="message">{item.message}</p>
        <label>Status<select disabled={pending} value={item.status} onChange={async event => {
          const status = event.target.value;
          if (await mutate('/submissions/' + item.id, 'PATCH', {status}, current => ({
            ...current, submissions: current.submissions.map(record => record.id === item.id ? {...record, status} : record),
          }))) setNotice('Submission status saved.');
        }}><option>New</option><option>Reviewed</option><option>Closed</option></select></label>
        <button disabled={pending} className="secondary danger" onClick={async () => {
          if (window.confirm('Delete this submission?') &&
            await mutate('/submissions/' + item.id, 'DELETE', undefined, current => ({
              ...current, submissions: current.submissions.filter(record => record.id !== item.id),
            }))) setNotice('Submission deleted.');
        }}>Delete submission</button>
      </article>)}</div>
    </>}
    </section>
    <div className="reset"><button disabled={pending} className="secondary danger" onClick={async () => {
      if (window.confirm('Replace all tenant records with the original listings and delete every submission?') && await mutate('/reset', 'POST', {}, (_, result) => result)) {setEditor(null); setNotice('Original listings restored.');}
    }}>Restore original listings</button></div>
    </div>
  </div>;
}

createRoot(document.getElementById('root')).render(<App/>);
