import React, { useState, useEffect } from 'react';
import {
  ShoppingCart, UtensilsCrossed, Calendar, Search, ShieldCheck,
  Plus, Minus, X, CheckCircle2, Package, Settings,
  LogOut, LayoutDashboard, ChefHat, Table as TableIcon, Printer, MapPin, Clock, ArrowRight
} from 'lucide-react';

const API_BASE = '/api';

const LOCATIONS = [
  {
    id: 'soho',
    name: 'Soho',
    tagline: 'The original hole-in-the-wall kababi',
    description: 'Intimate counter seating and open-fire mangal grills inspired by the bustling hole-in-the-wall kababis of Tehran. Hosts groups of up to 18 guests, with full private hires available.',
    address: '27 Romilly St, Soho, W1D 5AL',
    hours: 'Mon–Sun: 12:00 PM – 11:00 PM',
    award: 'Michelin Bib Gourmand',
    image: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=1200&q=85'
  },
  {
    id: 'borough',
    name: 'Borough',
    tagline: 'A Qajari-inspired Persian townhouse',
    description: 'Set across two floors near Borough Market, echoing a Qajari-inspired townhouse in the foothills of the Alborz mountains. Hosts groups up to 54 guests including semi-exclusive first floor hire.',
    address: '1 Bedale St, London SE1 9AL',
    hours: 'Mon–Sun: 12:00 PM – 11:30 PM',
    award: 'Michelin Bib Gourmand',
    image: 'https://images.unsplash.com/photo-1552566626-52f8b828add9?w=1200&q=85'
  },
  {
    id: 'mayfair',
    name: 'Mayfair',
    tagline: 'A family villa on the Caspian Coast',
    description: 'Inspired by a family villa on the Caspian Coast, featuring our downstairs Private Dining Room for 8 (with TV, PS5 & Samarkand menu) and upstairs semi-private dining for 14.',
    address: '80 Duke St, Mayfair, W1K 6JG',
    hours: 'Tue–Sun: 12:00 PM – 11:30 PM',
    award: 'Private Dining & Samarkand Menu',
    image: 'https://images.unsplash.com/photo-1544148103-0773bf10d330?w=1200&q=85'
  },
  {
    id: 'uae',
    name: 'Dubai & Sharjah',
    tagline: 'Middle Eastern warmth meets Tehran soul',
    description: 'Bringing our signature charcoal-grilled koobideh, freshly baked taftoon bread, and saffron-infused stews to the heart of the Emirates.',
    address: 'Dar Wasl Mall, Al Wasl Rd, Dubai',
    hours: 'Daily: 12:00 PM – 12:00 AM',
    award: 'International Flagship',
    image: 'https://images.unsplash.com/photo-1559339352-11d035aa65de?w=1200&q=85'
  }
];

export default function App() {
  const [view, setView] = useState('menu'); // 'menu' | 'reserve' | 'track' | 'admin'
  const [activeLoc, setActiveLoc] = useState(LOCATIONS[0]);
  const [settings, setSettings] = useState({ restaurant_name: 'Berenjak', restaurant_logo: '', currency_symbol: '£', tax_rate: '0.10', delivery_fee: '4.50' });
  const [categories, setCategories] = useState([]);
  const [menuItems, setMenuItems] = useState([]);
  const [tables, setTables] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Cart & Checkout
  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutForm, setCheckoutForm] = useState({
    customer_name: '',
    customer_phone: '',
    order_type: 'dine_in',
    table_id: '',
    delivery_address: '',
    payment_method: 'cash',
    notes: ''
  });
  const [placedOrder, setPlacedOrder] = useState(null);
  const [slipOrder, setSlipOrder] = useState(null);

  // Reservation
  const [resForm, setResForm] = useState({
    customer_name: '',
    customer_email: '',
    customer_phone: '',
    party_size: 2,
    reservation_date: new Date().toISOString().split('T')[0],
    reservation_time: '19:30',
    notes: ''
  });
  const [resSuccess, setResSuccess] = useState(null);

  // Order Tracking
  const [trackNumber, setTrackNumber] = useState('');
  const [trackedOrder, setTrackedOrder] = useState(null);
  const [trackError, setTrackError] = useState('');

  // Admin Auth & Data
  const [token, setToken] = useState(localStorage.getItem('rms_token') || '');
  const [user, setUser] = useState(JSON.parse(localStorage.getItem('rms_user') || 'null'));
  const [loginForm, setLoginForm] = useState({ email: '', password: '' });
  const [loginError, setLoginError] = useState('');
  const [adminTab, setAdminTab] = useState('dashboard');
  const [stats, setStats] = useState(null);
  const [orders, setOrders] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [newItemForm, setNewItemForm] = useState({ category_id: '', name: '', description: '', price: '', image_url: '', prep_time_mins: 15 });
  const [settingsForm, setSettingsForm] = useState({});

  useEffect(() => {
    fetchPublicData();
  }, []);

  useEffect(() => {
    if (token && view === 'admin') {
      fetchAdminData();
    }
  }, [token, view, adminTab]);

  async function fetchPublicData() {
    try {
      const [setRes, catRes, menuRes, tabRes] = await Promise.all([
        fetch(`${API_BASE}/settings`),
        fetch(`${API_BASE}/categories`),
        fetch(`${API_BASE}/menu`),
        fetch(`${API_BASE}/tables`)
      ]);
      const setData = await setRes.json();
      setSettings(setData);
      setSettingsForm(setData);
      setCategories(await catRes.json());
      setMenuItems(await menuRes.json());
      setTables(await tabRes.json());
    } catch (err) {
      console.error('Failed to load initial data:', err);
    }
  }

  async function fetchAdminData() {
    const headers = { Authorization: `Bearer ${token}` };
    try {
      const [statsRes, ordRes, resRes] = await Promise.all([
        fetch(`${API_BASE}/dashboard/stats`, { headers }),
        fetch(`${API_BASE}/orders`, { headers }),
        fetch(`${API_BASE}/reservations`, { headers })
      ]);
      if (statsRes.status === 401 || statsRes.status === 403) {
        handleLogout();
        return;
      }
      setStats(await statsRes.json());
      setOrders(await ordRes.json());
      setReservations(await resRes.json());
    } catch (err) {
      console.error('Admin fetch error:', err);
    }
  }

  function addToCart(item) {
    setCart(prev => {
      const existing = prev.find(i => i.id === item.id);
      if (existing) {
        return prev.map(i => i.id === item.id ? { ...i, quantity: i.quantity + 1 } : i);
      }
      return [...prev, { ...item, quantity: 1 }];
    });
  }

  function updateCartQty(id, delta) {
    setCart(prev => prev
      .map(i => i.id === id ? { ...i, quantity: i.quantity + delta } : i)
      .filter(i => i.quantity > 0)
    );
  }

  const cartSubtotal = cart.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const taxRate = parseFloat(settings.tax_rate || 0.08);
  const cartTax = Math.round(cartSubtotal * taxRate);
  const deliveryFee = checkoutForm.order_type === 'delivery' ? parseFloat(settings.delivery_fee || 150) : 0;
  const cartTotal = cartSubtotal + cartTax + deliveryFee;

  async function handlePlaceOrder(e) {
    e.preventDefault();
    if (cart.length === 0) return;
    try {
      const res = await fetch(`${API_BASE}/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...checkoutForm,
          table_id: checkoutForm.table_id ? Number(checkoutForm.table_id) : null,
          items: cart.map(i => ({ menu_item_id: i.id, quantity: i.quantity }))
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Order failed');
      setPlacedOrder(data);
      setCart([]);
    } catch (err) {
      alert(err.message);
    }
  }

  async function handleCreateReservation(e) {
    e.preventDefault();
    try {
      const res = await fetch(`${API_BASE}/reservations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(resForm)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Reservation failed');
      setResSuccess(data);
    } catch (err) {
      alert(err.message);
    }
  }

  async function handleTrackOrder(e) {
    e.preventDefault();
    setTrackError('');
    setTrackedOrder(null);
    if (!trackNumber.trim()) return;
    try {
      const res = await fetch(`${API_BASE}/orders/track/${encodeURIComponent(trackNumber.trim())}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Order not found');
      setTrackedOrder(data);
    } catch (err) {
      setTrackError(err.message);
    }
  }

  async function handleLogin(e) {
    e.preventDefault();
    setLoginError('');
    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(loginForm)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Login failed');
      localStorage.setItem('rms_token', data.token);
      localStorage.setItem('rms_user', JSON.stringify(data.user));
      setToken(data.token);
      setUser(data.user);
    } catch (err) {
      setLoginError(err.message);
    }
  }

  function handleLogout() {
    localStorage.removeItem('rms_token');
    localStorage.removeItem('rms_user');
    setToken('');
    setUser(null);
  }

  async function updateOrderStatus(orderId, status) {
    await fetch(`${API_BASE}/orders/${orderId}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ status })
    });
    fetchAdminData();
  }

  async function updateReservationStatus(resId, status, table_id) {
    await fetch(`${API_BASE}/reservations/${resId}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ status, table_id })
    });
    fetchAdminData();
  }

  async function handleAddMenuItem(e) {
    e.preventDefault();
    const res = await fetch(`${API_BASE}/menu`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(newItemForm)
    });
    if (res.ok) {
      setNewItemForm({ category_id: '', name: '', description: '', price: '', image_url: '', prep_time_mins: 15 });
      fetchPublicData();
    }
  }

  async function toggleItemAvailability(item) {
    await fetch(`${API_BASE}/menu/${item.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ is_available: !item.is_available })
    });
    fetchPublicData();
  }

  async function handleSaveSettings(e) {
    e.preventDefault();
    const res = await fetch(`${API_BASE}/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(settingsForm)
    });
    if (res.ok) {
      const updated = await res.json();
      setSettings(updated);
      alert('Settings saved!');
    }
  }

  function printSlip(order) {
    setSlipOrder(order);
    setTimeout(() => {
      window.print();
    }, 100);
  }

  function scrollToSection(id) {
    setView('menu');
    setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
    }, 50);
  }

  const filteredMenu = menuItems.filter(item => {
    const matchesCat = selectedCategory === 'all' || String(item.category_id) === String(selectedCategory);
    const matchesSearch = !searchQuery || item.name.toLowerCase().includes(searchQuery.toLowerCase()) || (item.description || '').toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCat && matchesSearch;
  });

  const sym = settings.currency_symbol || '£';
  const brandTitle = settings.restaurant_name || 'Berenjak';

  return (
    <div>
      {/* Minimalist Sticky Navbar */}
      <header className="navbar">
        <div className="container navbar-inner">
          <div className="brand-slot" onClick={() => setView('menu')} style={{ cursor: 'pointer' }}>
            {settings.restaurant_logo ? (
              <img src={settings.restaurant_logo} alt={brandTitle} className="brand-logo-img" />
            ) : null}
            <span className="brand-name">{brandTitle}</span>
          </div>

          <nav className="nav-links">
            <button className="nav-btn" onClick={() => scrollToSection('locations')}>Locations</button>
            <button className="nav-btn" onClick={() => scrollToSection('story')}>Our Story</button>
            <button className={`nav-btn ${view === 'menu' ? 'active' : ''}`} onClick={() => scrollToSection('menus')}>Menus</button>
            <button className="nav-btn" onClick={() => scrollToSection('private-dining')}>Private Dining</button>
            <button className={`nav-btn ${view === 'reserve' ? 'active' : ''}`} onClick={() => setView('reserve')}>Book</button>
            <button className={`nav-btn ${view === 'track' ? 'active' : ''}`} onClick={() => setView('track')}>Track</button>
            <button className={`nav-btn ${view === 'admin' ? 'active' : ''}`} onClick={() => setView('admin')}>Admin</button>
          </nav>

          <button className="cart-btn" onClick={() => { setPlacedOrder(null); setCartOpen(true); }}>
            <ShoppingCart size={16} />
            <span>Order ({cart.reduce((s, i) => s + i.quantity, 0)})</span>
          </button>
        </div>
      </header>

      {/* MAIN HOMEPAGE (BERENJAK FULL REPLICATION) */}
      {view === 'menu' && (
        <>
          {/* 1. Full-Bleed Editorial Hero with Looping Intro Video */}
          <section className="hero-editorial">
            <video
              className="hero-video"
              autoPlay
              muted
              loop
              playsInline
              poster="https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=1800&q=85"
            >
              <source src="https://assets.mixkit.co/videos/preview/mixkit-grilling-meat-on-a-charcoal-barbecue-42874-large.mp4" type="video/mp4" />
              <source src="https://assets.mixkit.co/videos/preview/mixkit-flames-of-a-barbecue-grill-42875-large.mp4" type="video/mp4" />
            </video>
            <div className="hero-bg" />
            <div className="container">
              <div className="hero-inner">
                <span className="hero-eyebrow">Berenjak • Persian Kababi</span>
                <h1>Around the sofreh, cooked over open charcoal.</h1>
                <p>
                  Inspired by the bustling hole-in-the-wall kababis of Tehran and warm family townhouses—serving hand-minced koobideh, smoky mazeh, and freshly baked bread meant to be shared elbow-to-elbow.
                </p>
                <div className="hero-actions">
                  <button className="btn btn-primary" onClick={() => setView('reserve')}>
                    <Calendar size={16} /> Book a Table
                  </button>
                  <button className="btn btn-outline-light" onClick={() => scrollToSection('menus')}>
                    Explore Menus <ArrowRight size={16} />
                  </button>
                </div>
              </div>
            </div>
            <div className="scroll-cue">Scroll down to explore</div>
          </section>

          {/* 2. Locations Showcase Module */}
          <section id="locations" className="section section-dark">
            <div className="container">
              <span className="section-eyebrow">Our Houses</span>
              <h2 className="section-title">Locations &amp; Atmospheres</h2>

              <div className="location-tabs">
                {LOCATIONS.map(loc => (
                  <button
                    key={loc.id}
                    className={`loc-tab ${activeLoc.id === loc.id ? 'active' : ''}`}
                    onClick={() => setActiveLoc(loc)}
                  >
                    {loc.name}
                  </button>
                ))}
              </div>

              <div className="location-showcase">
                <img src={activeLoc.image} alt={activeLoc.name} className="location-img" />
                <div>
                  <span className="section-eyebrow">{activeLoc.award}</span>
                  <h3 style={{ fontSize: '2.4rem', marginBottom: '10px', color: '#faf7f2' }}>{activeLoc.name} — <em>{activeLoc.tagline}</em></h3>
                  <p style={{ color: 'rgba(250,247,242,0.78)', fontSize: '1rem' }}>{activeLoc.description}</p>

                  <div className="location-meta">
                    <div>
                      <small><MapPin size={12} style={{ display: 'inline', marginRight: 4 }} />Address</small>
                      <span>{activeLoc.address}</span>
                    </div>
                    <div>
                      <small><Clock size={12} style={{ display: 'inline', marginRight: 4 }} />Hours</small>
                      <span>{activeLoc.hours}</span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                    <button
                      className="btn btn-primary"
                      onClick={() => {
                        setResForm(prev => ({ ...prev, notes: `Preferred Location: ${activeLoc.name}` }));
                        setView('reserve');
                      }}
                    >
                      Book {activeLoc.name}
                    </button>
                    <button className="btn btn-outline-light" onClick={() => scrollToSection('menus')}>
                      View Menu
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 3. The Brand Story / Ethos */}
          <section id="story" className="section section-sand">
            <div className="container">
              <div className="story-grid">
                <div>
                  <span className="section-eyebrow">The Story of Berenjak</span>
                  <h2 className="section-title">Named for a golden toasted rice snack, born in Tehran’s kababis.</h2>
                  <p style={{ color: 'var(--text-muted)', marginBottom: '16px', fontSize: '1.02rem' }}>
                    Founded by Kian Samyani and inspired by childhood memories of family trips to Iran, Berenjak takes its name from the crunchy toasted rice snack made by Kian’s aunt, Khaleh Nahid.
                  </p>
                  <p style={{ color: 'var(--text-muted)', marginBottom: '26px', fontSize: '1.02rem' }}>
                    Every dish is crafted to sit at the centre of the <em>sofreh</em>: smoky Kashk e Bademjoon, crispy tahdig, hand-minced charcoal kababs, and slow-simmered khoresht served with warm taftoon bread.
                  </p>
                  <button className="btn btn-outline" onClick={() => setView('reserve')}>
                    Reserve Your Sofreh
                  </button>
                </div>
                <img
                  src="https://images.unsplash.com/photo-1544025162-d76694265947?w=1200&q=85"
                  alt="Charcoal grilled dishes"
                  className="story-img"
                />
              </div>
            </div>
          </section>

          {/* 4. Interactive Menus (Connected to SQLite Backend) */}
          <section id="menus" className="section">
            <div className="container">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '16px', marginBottom: '28px' }}>
                <div>
                  <span className="section-eyebrow">À La Carte &amp; Feasts</span>
                  <h2 className="section-title" style={{ marginBottom: 0 }}>Our Kitchen Menu</h2>
                </div>
                <div className="search-box">
                  <Search size={16} />
                  <input
                    type="text"
                    placeholder="Search dishes, kababs, mazeh..."
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                  />
                </div>
              </div>

              <div className="menu-controls">
                <div className="category-pills">
                  <button className={`pill ${selectedCategory === 'all' ? 'active' : ''}`} onClick={() => setSelectedCategory('all')}>
                    All Dishes
                  </button>
                  {categories.map(cat => (
                    <button key={cat.id} className={`pill ${String(selectedCategory) === String(cat.id) ? 'active' : ''}`} onClick={() => setSelectedCategory(cat.id)}>
                      {cat.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="menu-grid">
                {filteredMenu.map(item => (
                  <div className="card" key={item.id}>
                    <img
                      src={item.image_url || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&q=80'}
                      alt={item.name}
                      className="menu-card-img"
                    />
                    <div className="menu-card-body">
                      <div className="menu-card-header">
                        <h3 className="menu-card-title">{item.name}</h3>
                        <span className="menu-card-price">{sym} {item.price}</span>
                      </div>
                      <p className="menu-card-desc">{item.description}</p>
                      <div className="menu-card-footer">
                        <span className={`badge ${item.is_available ? 'badge-success' : 'badge-danger'}`}>
                          {item.is_available ? `~${item.prep_time_mins} mins` : 'Sold Out'}
                        </span>
                        <button
                          className="btn btn-primary btn-sm"
                          disabled={!item.is_available}
                          onClick={() => addToCart(item)}
                        >
                          <Plus size={14} /> Add to Order
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* 5. Private Dining & Group Feasts */}
          <section id="private-dining" className="section section-dark">
            <div className="container">
              <span className="section-eyebrow">Groups &amp; Celebrations</span>
              <h2 className="section-title">Private Dining &amp; Feasts</h2>
              <p style={{ color: 'rgba(250,247,242,0.75)', maxWidth: '640px' }}>
                From intimate downstairs dining rooms for 8 guests to grand celebratory group feasts, our team curates bespoke sharing menus for every occasion.
              </p>

              <div className="private-grid">
                <div className="private-card">
                  <h3>Mayfair — Downstairs Room</h3>
                  <p style={{ color: 'rgba(250,247,242,0.72)', marginBottom: '18px', fontSize: '0.94rem' }}>
                    Seats up to 8 guests in complete privacy featuring TV &amp; PlayStation 5, our premium Samarkand menu, cocktail fountains, and Magnum wines (16+ only).
                  </p>
                  <button className="btn btn-outline-light btn-sm" onClick={() => { setResForm(p => ({ ...p, party_size: 8, notes: 'Mayfair Private Downstairs Room Enquiry' })); setView('reserve'); }}>
                    Enquire Now
                  </button>
                </div>
                <div className="private-card">
                  <h3>Mayfair — Upstairs Semi-Private</h3>
                  <p style={{ color: 'rgba(250,247,242,0.72)', marginBottom: '18px', fontSize: '0.94rem' }}>
                    Accommodates up to 14 seated guests in the main dining room with natural light and Duke Street views (wheelchair accessible).
                  </p>
                  <button className="btn btn-outline-light btn-sm" onClick={() => { setResForm(p => ({ ...p, party_size: 14, notes: 'Mayfair Upstairs Semi-Private Enquiry' })); setView('reserve'); }}>
                    Enquire Now
                  </button>
                </div>
                <div className="private-card">
                  <h3>Borough &amp; Soho Group Feasts</h3>
                  <p style={{ color: 'rgba(250,247,242,0.72)', marginBottom: '18px', fontSize: '0.94rem' }}>
                    Host up to 18 guests at Soho or up to 54 guests at Borough (semi-exclusive first floor) with abundant set feasts around the sofreh.
                  </p>
                  <button className="btn btn-outline-light btn-sm" onClick={() => { setResForm(p => ({ ...p, party_size: 12, notes: 'Borough / Soho Group Set Feast' })); setView('reserve'); }}>
                    Book Group Table
                  </button>
                </div>
              </div>
            </div>
          </section>
        </>
      )}

      {/* RESERVATION VIEW */}
      {view === 'reserve' && (
        <main className="container" style={{ padding: '56px 20px', maxWidth: '620px' }}>
          <div className="card" style={{ padding: '32px' }}>
            <span className="section-eyebrow">Reservations</span>
            <h2 style={{ fontSize: '2.2rem', marginBottom: '8px' }}>Book a Table</h2>
            <p style={{ color: 'var(--text-muted)', marginBottom: '22px', fontSize: '0.92rem' }}>
              Reserve your sofreh in advance. Our team will confirm your table shortly.
            </p>
            {resSuccess ? (
              <div style={{ textAlign: 'center', padding: '24px 0' }}>
                <CheckCircle2 size={48} color="var(--success)" style={{ margin: '0 auto 12px' }} />
                <h3>Reservation Request Received!</h3>
                <p style={{ color: 'var(--text-muted)', marginTop: '8px' }}>
                  Thank you, {resSuccess.customer_name}. Your request for {resSuccess.party_size} guests on {resSuccess.reservation_date} at {resSuccess.reservation_time} is pending confirmation.
                </p>
                <button className="btn btn-primary" style={{ marginTop: '20px' }} onClick={() => setResSuccess(null)}>
                  Make Another Booking
                </button>
              </div>
            ) : (
              <form onSubmit={handleCreateReservation}>
                <div className="form-group">
                  <label>Full Name *</label>
                  <input className="form-control" required value={resForm.customer_name} onChange={e => setResForm({ ...resForm, customer_name: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>Phone Number *</label>
                  <input className="form-control" required value={resForm.customer_phone} onChange={e => setResForm({ ...resForm, customer_phone: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>Email (Optional)</label>
                  <input type="email" className="form-control" value={resForm.customer_email} onChange={e => setResForm({ ...resForm, customer_email: e.target.value })} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
                  <div className="form-group">
                    <label>Guests *</label>
                    <input type="number" min="1" max="20" className="form-control" required value={resForm.party_size} onChange={e => setResForm({ ...resForm, party_size: e.target.value })} />
                  </div>
                  <div className="form-group">
                    <label>Date *</label>
                    <input type="date" className="form-control" required value={resForm.reservation_date} onChange={e => setResForm({ ...resForm, reservation_date: e.target.value })} />
                  </div>
                  <div className="form-group">
                    <label>Time *</label>
                    <input type="time" className="form-control" required value={resForm.reservation_time} onChange={e => setResForm({ ...resForm, reservation_time: e.target.value })} />
                  </div>
                </div>
                <div className="form-group">
                  <label>Location / Special Requests</label>
                  <textarea className="form-control" rows="2" value={resForm.notes} onChange={e => setResForm({ ...resForm, notes: e.target.value })} />
                </div>
                <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>Confirm Reservation</button>
              </form>
            )}
          </div>
        </main>
      )}

      {/* TRACK ORDER VIEW */}
      {view === 'track' && (
        <main className="container" style={{ padding: '56px 20px', maxWidth: '600px' }}>
          <div className="card" style={{ padding: '32px' }}>
            <span className="section-eyebrow">Live Kitchen Status</span>
            <h2 style={{ fontSize: '2.2rem', marginBottom: '8px' }}>Track Your Order</h2>
            <p style={{ color: 'var(--text-muted)', marginBottom: '20px', fontSize: '0.92rem' }}>
              Enter your order number (e.g. ORD-1001) to check live kitchen status.
            </p>
            <form onSubmit={handleTrackOrder} style={{ display: 'flex', gap: '10px', marginBottom: '20px' }}>
              <input
                className="form-control"
                placeholder="Enter Order Number..."
                value={trackNumber}
                onChange={e => setTrackNumber(e.target.value)}
              />
              <button type="submit" className="btn btn-primary">Track</button>
            </form>

            {trackError && <p style={{ color: 'var(--danger)', fontSize: '0.9rem' }}>{trackError}</p>}

            {trackedOrder && (
              <div style={{ borderTop: '1px solid var(--border)', paddingTop: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                  <h3>{trackedOrder.order_number}</h3>
                  <span className="badge badge-info" style={{ textTransform: 'uppercase' }}>{trackedOrder.status}</span>
                </div>
                <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)', marginBottom: '12px' }}>
                  Customer: {trackedOrder.customer_name} • Type: {trackedOrder.order_type.replace('_', ' ')}
                </p>
                <div style={{ background: 'var(--surface-alt)', padding: '14px', borderRadius: '4px' }}>
                  {trackedOrder.items.map(i => (
                    <div key={i.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', marginBottom: '4px' }}>
                      <span>{i.quantity}x {i.item_name}</span>
                      <span>{sym} {i.total_price}</span>
                    </div>
                  ))}
                  <div style={{ borderTop: '1px solid var(--border)', marginTop: '8px', paddingTop: '8px', display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
                    <span>Total</span>
                    <span>{sym} {trackedOrder.total}</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </main>
      )}

      {/* ADMIN VIEW */}
      {view === 'admin' && (
        <main className="container" style={{ padding: '40px 20px' }}>
          {!token ? (
            <div className="card" style={{ maxWidth: '420px', margin: '40px auto', padding: '28px' }}>
              <h2 style={{ fontSize: '1.9rem', marginBottom: '8px' }}>Admin / Staff Login</h2>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '18px' }}>
                Demo Admin: <code>admin@restaurant.local</code> / <code>admin123</code>
              </p>
              {loginError && <p style={{ color: 'var(--danger)', fontSize: '0.88rem', marginBottom: '12px' }}>{loginError}</p>}
              <form onSubmit={handleLogin}>
                <div className="form-group">
                  <label>Email</label>
                  <input type="email" className="form-control" required value={loginForm.email} onChange={e => setLoginForm({ ...loginForm, email: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>Password</label>
                  <input type="password" className="form-control" required value={loginForm.password} onChange={e => setLoginForm({ ...loginForm, password: e.target.value })} />
                </div>
                <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>Sign In</button>
              </form>
            </div>
          ) : (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <div>
                  <h2 style={{ fontSize: '2.1rem' }}>Management Portal</h2>
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Signed in as {user?.name} ({user?.role})</p>
                </div>
                <button className="btn btn-outline btn-sm" onClick={handleLogout}>
                  <LogOut size={16} /> Logout
                </button>
              </div>

              <div className="admin-tabs">
                <button className={`nav-btn ${adminTab === 'dashboard' ? 'active' : ''}`} onClick={() => setAdminTab('dashboard')}>
                  <LayoutDashboard size={16} /> Dashboard
                </button>
                <button className={`nav-btn ${adminTab === 'orders' ? 'active' : ''}`} onClick={() => setAdminTab('orders')}>
                  <ChefHat size={16} /> Orders ({orders.length})
                </button>
                <button className={`nav-btn ${adminTab === 'menu' ? 'active' : ''}`} onClick={() => setAdminTab('menu')}>
                  <UtensilsCrossed size={16} /> Menu Items
                </button>
                <button className={`nav-btn ${adminTab === 'reservations' ? 'active' : ''}`} onClick={() => setAdminTab('reservations')}>
                  <TableIcon size={16} /> Reservations ({reservations.length})
                </button>
                <button className={`nav-btn ${adminTab === 'settings' ? 'active' : ''}`} onClick={() => setAdminTab('settings')}>
                  <Settings size={16} /> Settings
                </button>
              </div>

              {adminTab === 'dashboard' && stats && (
                <div className="stats-grid">
                  <div className="stat-card">
                    <div className="stat-label">Total Revenue</div>
                    <div className="stat-value">{sym} {stats.totalRevenue}</div>
                  </div>
                  <div className="stat-card">
                    <div className="stat-label">Active Orders</div>
                    <div className="stat-value">{stats.activeOrders}</div>
                  </div>
                  <div className="stat-card">
                    <div className="stat-label">Pending Reservations</div>
                    <div className="stat-value">{stats.pendingReservations}</div>
                  </div>
                  <div className="stat-card">
                    <div className="stat-label">Available Tables</div>
                    <div className="stat-value">{stats.availableTables} / {stats.totalTables}</div>
                  </div>
                </div>
              )}

              {adminTab === 'orders' && (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Order #</th>
                        <th>Customer</th>
                        <th>Type</th>
                        <th>Items</th>
                        <th>Total</th>
                        <th>Status</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orders.map(o => (
                        <tr key={o.id}>
                          <td><strong>{o.order_number}</strong></td>
                          <td>{o.customer_name}<br /><small style={{ color: 'var(--text-muted)' }}>{o.customer_phone}</small></td>
                          <td>{o.order_type.replace('_', ' ')}</td>
                          <td>{o.items?.map(i => `${i.quantity}x ${i.item_name}`).join(', ')}</td>
                          <td>{sym} {o.total}</td>
                          <td><span className="badge badge-info">{o.status}</span></td>
                          <td>
                            <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                              <select
                                className="form-control"
                                style={{ padding: '5px 8px', width: 'auto' }}
                                value={o.status}
                                onChange={e => updateOrderStatus(o.id, e.target.value)}
                              >
                                <option value="pending">Pending</option>
                                <option value="confirmed">Confirmed</option>
                                <option value="preparing">Preparing</option>
                                <option value="ready">Ready</option>
                                <option value="completed">Completed</option>
                                <option value="cancelled">Cancelled</option>
                              </select>
                              <button className="btn btn-outline btn-sm" onClick={() => printSlip(o)} title="Print Slip">
                                <Printer size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {adminTab === 'menu' && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '24px', alignItems: 'start' }}>
                  <div className="card" style={{ padding: '20px' }}>
                    <h3 style={{ marginBottom: '14px' }}>Add Menu Item</h3>
                    <form onSubmit={handleAddMenuItem}>
                      <div className="form-group">
                        <label>Category</label>
                        <select className="form-control" required value={newItemForm.category_id} onChange={e => setNewItemForm({ ...newItemForm, category_id: e.target.value })}>
                          <option value="">Select category</option>
                          {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                      </div>
                      <div className="form-group">
                        <label>Item Name</label>
                        <input className="form-control" required value={newItemForm.name} onChange={e => setNewItemForm({ ...newItemForm, name: e.target.value })} />
                      </div>
                      <div className="form-group">
                        <label>Price ({sym})</label>
                        <input type="number" className="form-control" required value={newItemForm.price} onChange={e => setNewItemForm({ ...newItemForm, price: e.target.value })} />
                      </div>
                      <div className="form-group">
                        <label>Description</label>
                        <textarea className="form-control" rows="2" value={newItemForm.description} onChange={e => setNewItemForm({ ...newItemForm, description: e.target.value })} />
                      </div>
                      <div className="form-group">
                        <label>Image URL</label>
                        <input className="form-control" value={newItemForm.image_url} onChange={e => setNewItemForm({ ...newItemForm, image_url: e.target.value })} />
                      </div>
                      <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>Add Item</button>
                    </form>
                  </div>

                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Item</th>
                          <th>Category</th>
                          <th>Price</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {menuItems.map(item => (
                          <tr key={item.id}>
                            <td><strong>{item.name}</strong></td>
                            <td>{item.category_name}</td>
                            <td>{sym} {item.price}</td>
                            <td>
                              <button
                                className={`btn btn-sm ${item.is_available ? 'btn-outline' : 'btn-primary'}`}
                                onClick={() => toggleItemAvailability(item)}
                              >
                                {item.is_available ? 'Available' : 'Sold Out'}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {adminTab === 'reservations' && (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Guest</th>
                        <th>Party</th>
                        <th>Date &amp; Time</th>
                        <th>Notes</th>
                        <th>Status</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reservations.map(r => (
                        <tr key={r.id}>
                          <td><strong>{r.customer_name}</strong><br /><small>{r.customer_phone}</small></td>
                          <td>{r.party_size} guests</td>
                          <td>{r.reservation_date} at {r.reservation_time}</td>
                          <td><small>{r.notes || '—'}</small></td>
                          <td><span className="badge badge-warning">{r.status}</span></td>
                          <td>
                            <select
                              className="form-control"
                              style={{ padding: '5px 8px', width: 'auto' }}
                              value={r.status}
                              onChange={e => updateReservationStatus(r.id, e.target.value, r.table_id)}
                            >
                              <option value="pending">Pending</option>
                              <option value="confirmed">Confirmed</option>
                              <option value="seated">Seated</option>
                              <option value="completed">Completed</option>
                              <option value="cancelled">Cancelled</option>
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {adminTab === 'settings' && (
                <div className="card" style={{ maxWidth: '540px', padding: '24px' }}>
                  <h3 style={{ marginBottom: '16px' }}>Restaurant Settings</h3>
                  <form onSubmit={handleSaveSettings}>
                    <div className="form-group">
                      <label>Restaurant Name</label>
                      <input className="form-control" value={settingsForm.restaurant_name || ''} onChange={e => setSettingsForm({ ...settingsForm, restaurant_name: e.target.value })} />
                    </div>
                    <div className="form-group">
                      <label>Logo Image URL</label>
                      <input className="form-control" value={settingsForm.restaurant_logo || ''} onChange={e => setSettingsForm({ ...settingsForm, restaurant_logo: e.target.value })} />
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                      <div className="form-group">
                        <label>Tax Rate (e.g. 0.08 = 8%)</label>
                        <input className="form-control" value={settingsForm.tax_rate || ''} onChange={e => setSettingsForm({ ...settingsForm, tax_rate: e.target.value })} />
                      </div>
                      <div className="form-group">
                        <label>Delivery Fee ({sym})</label>
                        <input className="form-control" value={settingsForm.delivery_fee || ''} onChange={e => setSettingsForm({ ...settingsForm, delivery_fee: e.target.value })} />
                      </div>
                    </div>
                    <button type="submit" className="btn btn-primary">Save Settings</button>
                  </form>
                </div>
              )}
            </div>
          )}
        </main>
      )}

      {/* COMPREHENSIVE FOOTER (Berenjak Style) */}
      <footer className="footer">
        <div className="container">
          <div className="footer-grid">
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '14px' }}>
                {settings.restaurant_logo && <img src={settings.restaurant_logo} alt={brandTitle} className="brand-logo-img" />}
                <span className="brand-name">{brandTitle}</span>
              </div>
              <p style={{ fontSize: '0.88rem', lineHeight: 1.7 }}>
                Charcoal-grilled kababs, traditional mazeh, and warm Persian hospitality around the sofreh.
              </p>
            </div>

            <div>
              <h4>Locations</h4>
              {LOCATIONS.map(l => (
                <button key={l.id} className="footer-link" onClick={() => { setActiveLoc(l); scrollToSection('locations'); }}>
                  {l.name}
                </button>
              ))}
            </div>

            <div>
              <h4>Explore</h4>
              <button className="footer-link" onClick={() => scrollToSection('menus')}>Menus</button>
              <button className="footer-link" onClick={() => scrollToSection('story')}>Our Story</button>
              <button className="footer-link" onClick={() => scrollToSection('private-dining')}>Private Dining</button>
              <button className="footer-link" onClick={() => setView('reserve')}>Book a Table</button>
            </div>

            <div>
              <h4>Guests &amp; Staff</h4>
              <button className="footer-link" onClick={() => setView('track')}>Track Your Order</button>
              <button className="footer-link" onClick={() => { setPlacedOrder(null); setCartOpen(true); }}>Your Order Cart</button>
              <button className="footer-link" onClick={() => setView('admin')}>Staff &amp; Admin Portal</button>
            </div>
          </div>

          <div className="footer-bottom">
            <span>© {new Date().getFullYear()} {brandTitle}. All rights reserved.</span>
            <span>Open Daily: 12:00 PM – 11:30 PM</span>
          </div>
        </div>
      </footer>

      {/* CART DRAWER */}
      {cartOpen && (
        <div className="overlay" onClick={() => setCartOpen(false)}>
          <div className="drawer" onClick={e => e.stopPropagation()}>
            <div className="drawer-header">
              <h3 style={{ fontSize: '1.6rem' }}>Your Order</h3>
              <button className="nav-btn" style={{ color: 'var(--text)' }} onClick={() => setCartOpen(false)}><X size={20} /></button>
            </div>

            <div className="drawer-body">
              {placedOrder ? (
                <div style={{ textAlign: 'center', padding: '24px 0' }}>
                  <CheckCircle2 size={52} color="var(--success)" style={{ margin: '0 auto 12px' }} />
                  <h3>Order Placed Successfully!</h3>
                  <p style={{ marginTop: '8px', color: 'var(--text-muted)' }}>
                    Your Order Number is:
                  </p>
                  <div style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--primary)', margin: '8px 0' }}>
                    {placedOrder.order_number}
                  </div>
                  <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                    Use this number in "Track Order" to see live kitchen updates.
                  </p>
                  <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', marginTop: '20px' }}>
                    <button className="btn btn-outline" onClick={() => printSlip(placedOrder)}>
                      <Printer size={16} /> Print Slip
                    </button>
                    <button className="btn btn-primary" onClick={() => { setCartOpen(false); setTrackNumber(placedOrder.order_number); setView('track'); }}>
                      Track Order
                    </button>
                  </div>
                </div>
              ) : cart.length === 0 ? (
                <p style={{ color: 'var(--text-muted)', textAlign: 'center', marginTop: '40px' }}>Your cart is empty.</p>
              ) : (
                <>
                  {cart.map(item => (
                    <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '12px', borderBottom: '1px solid var(--border)' }}>
                      <div>
                        <div style={{ fontWeight: 600 }}>{item.name}</div>
                        <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{sym} {item.price} each</div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <button className="btn btn-outline btn-sm" onClick={() => updateCartQty(item.id, -1)}><Minus size={14} /></button>
                        <span style={{ fontWeight: 600, minWidth: '20px', textAlign: 'center' }}>{item.quantity}</span>
                        <button className="btn btn-outline btn-sm" onClick={() => updateCartQty(item.id, 1)}><Plus size={14} /></button>
                      </div>
                    </div>
                  ))}

                  <form id="checkout-form" onSubmit={handlePlaceOrder} style={{ marginTop: '12px' }}>
                    <div className="form-group">
                      <label>Order Type</label>
                      <select className="form-control" value={checkoutForm.order_type} onChange={e => setCheckoutForm({ ...checkoutForm, order_type: e.target.value })}>
                        <option value="dine_in">Dine-In</option>
                        <option value="takeaway">Takeaway</option>
                        <option value="delivery">Delivery</option>
                      </select>
                    </div>
                    {checkoutForm.order_type === 'dine_in' && (
                      <div className="form-group">
                        <label>Select Table</label>
                        <select className="form-control" value={checkoutForm.table_id} onChange={e => setCheckoutForm({ ...checkoutForm, table_id: e.target.value })}>
                          <option value="">Any Available Table</option>
                          {tables.map(t => <option key={t.id} value={t.id}>{t.table_number} ({t.capacity} seats - {t.location})</option>)}
                        </select>
                      </div>
                    )}
                    {checkoutForm.order_type === 'delivery' && (
                      <div className="form-group">
                        <label>Delivery Address *</label>
                        <input className="form-control" required value={checkoutForm.delivery_address} onChange={e => setCheckoutForm({ ...checkoutForm, delivery_address: e.target.value })} />
                      </div>
                    )}
                    <div className="form-group">
                      <label>Your Name *</label>
                      <input className="form-control" required value={checkoutForm.customer_name} onChange={e => setCheckoutForm({ ...checkoutForm, customer_name: e.target.value })} />
                    </div>
                    <div className="form-group">
                      <label>Phone Number *</label>
                      <input className="form-control" required value={checkoutForm.customer_phone} onChange={e => setCheckoutForm({ ...checkoutForm, customer_phone: e.target.value })} />
                    </div>
                  </form>
                </>
              )}
            </div>

            {cart.length > 0 && !placedOrder && (
              <div className="drawer-footer">
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', marginBottom: '4px' }}>
                  <span>Subtotal</span><span>{sym} {cartSubtotal}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', marginBottom: '4px' }}>
                  <span>Tax ({Math.round(taxRate * 100)}%)</span><span>{sym} {cartTax}</span>
                </div>
                {deliveryFee > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', marginBottom: '4px' }}>
                    <span>Delivery Fee</span><span>{sym} {deliveryFee}</span>
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: '1.1rem', margin: '10px 0 14px' }}>
                  <span>Total</span><span>{sym} {cartTotal}</span>
                </div>
                <button type="submit" form="checkout-form" className="btn btn-primary" style={{ width: '100%' }}>
                  Place Order ({sym} {cartTotal})
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* PRINTABLE THERMAL SLIP */}
      {slipOrder && (
        <div className="printable-slip">
          <div style={{ textAlign: 'center', borderBottom: '1px dashed #000', paddingBottom: '8px', marginBottom: '8px' }}>
            <h2 style={{ fontSize: '16px', margin: 0 }}>{brandTitle.toUpperCase()}</h2>
            <div style={{ fontSize: '11px', marginTop: '4px' }}>Order #: {slipOrder.order_number}</div>
            <div style={{ fontSize: '11px' }}>{new Date(slipOrder.created_at || Date.now()).toLocaleString()}</div>
          </div>
          <div style={{ marginBottom: '8px', fontSize: '11px' }}>
            <div><strong>Customer:</strong> {slipOrder.customer_name}</div>
            <div><strong>Phone:</strong> {slipOrder.customer_phone}</div>
            <div><strong>Type:</strong> {slipOrder.order_type?.replace('_', ' ').toUpperCase()}</div>
            {slipOrder.table_number && <div><strong>Table:</strong> {slipOrder.table_number}</div>}
            {slipOrder.delivery_address && <div><strong>Address:</strong> {slipOrder.delivery_address}</div>}
          </div>
          <div style={{ borderTop: '1px dashed #000', borderBottom: '1px dashed #000', padding: '6px 0', marginBottom: '8px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold', marginBottom: '4px' }}>
              <span>Item</span>
              <span>Amount</span>
            </div>
            {(slipOrder.items || []).map((item, idx) => (
              <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px' }}>
                <span>{item.quantity}x {item.item_name}</span>
                <span>{sym} {item.total_price}</span>
              </div>
            ))}
          </div>
          <div style={{ fontSize: '11px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Subtotal:</span><span>{sym} {slipOrder.subtotal}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Tax:</span><span>{sym} {slipOrder.tax}</span>
            </div>
            {slipOrder.delivery_fee > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Delivery:</span><span>{sym} {slipOrder.delivery_fee}</span>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold', fontSize: '13px', marginTop: '4px', borderTop: '1px dashed #000', paddingTop: '4px' }}>
              <span>TOTAL:</span><span>{sym} {slipOrder.total}</span>
            </div>
          </div>
          <div style={{ textAlign: 'center', marginTop: '12px', fontSize: '11px' }}>
            Thank you for dining with us!
          </div>
        </div>
      )}
    </div>
  );
}
