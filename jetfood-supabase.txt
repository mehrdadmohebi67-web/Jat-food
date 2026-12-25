(() => {
  'use strict';
  const CONFIG = {
    url: 'https://kigvfkszhmbzwtkycnga.supabase.co',
    key: 'sb_publishable_q0xfxmjSX7NxU0eGuJuVPw_I9VnqSXX',
    bucket: 'organization-images'
  };
  const app = window.jetFoodApp;
  const loginBox = document.getElementById('demoAdminLogin');
  const loginForm = document.getElementById('demoAdminForm');
  const emailInput = document.getElementById('demoAdminPhone');
  const errorBox = document.getElementById('demoAdminError');
  const dashboard = document.getElementById('demoAdminDashboard');
  if (!app || !window.supabase || !window.supabase.createClient) {
    console.error('JetFood Supabase client could not be initialized.');
    return;
  }
  const client = window.supabase.createClient(CONFIG.url, CONFIG.key, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });
  window.jetFoodSupabase = client;
  let currentSession = null;
  let currentProfile = null;

  function setCloudNotice(message, tone) {
    let notice = document.getElementById('jetfoodCloudNotice');
    if (!notice) {
      notice = document.createElement('div');
      notice.id = 'jetfoodCloudNotice';
      notice.style.cssText = 'margin:10px auto;padding:10px 14px;border-radius:12px;font:12px Tahoma,Arial,sans-serif;line-height:1.8;text-align:center;max-width:1100px';
      const target = document.getElementById('restaurants') || document.querySelector('main') || document.body;
      target.prepend(notice);
    }
    notice.textContent = message;
    notice.style.background = tone === 'error' ? '#fff0ee' : tone === 'ok' ? '#eaf7ef' : '#eef4ff';
    notice.style.color = tone === 'error' ? '#a32920' : tone === 'ok' ? '#17633a' : '#24466d';
  }

  function normalizeHours(hourRows) {
    return Array.from({ length: 7 }, (_, day) => {
      const row = (hourRows || []).find(item => Number(item.day_of_week) === day);
      return row
        ? { closed: !!row.is_closed, slots: Array.isArray(row.slots) ? row.slots : [] }
        : { closed: true, slots: [] };
    });
  }

  async function loadSharedOrganizations() {
    const { data, error } = await client
      .from('organizations')
      .select('id,name,type,categories,description,phone,address,website,image_url,image_gallery,is_active,created_at,cities(name),organization_hours(day_of_week,is_closed,slots)')
      .order('created_at', { ascending: false });
    if (error) {
      console.error('JetFood organizations read failed:', error);
      setCloudNotice('اتصال به پایگاه داده برقرار نشد؛ اطلاعات مشترک بارگذاری نشد. اتصال اینترنت و تنظیمات Supabase را بررسی کن.', 'error');
      return false;
    }
    const rows = (data || []).map((row, index) => {
      const previous = app.getRestaurants().find(item => item.dbId === row.id) || {};
      const cityRelation = Array.isArray(row.cities) ? row.cities[0] : row.cities;
      return {
        id: previous.id || index + 1,
        dbId: row.id,
        name: row.name,
        city: cityRelation?.name || '',
        type: row.type || 'رستوران',
        categories: Array.isArray(row.categories) ? row.categories : [],
        active: !!row.is_active,
        website: row.website || '',
        phone: row.phone || '',
        address: row.address || '',
        image: row.image_url || '',
        imageGallery: Array.isArray(row.image_gallery) ? row.image_gallery : (row.image_url ? [row.image_url] : []),
        description: row.description || '',
        hours: normalizeHours(row.organization_hours),
        hoursManual: 'auto',
        views: previous.views || 0,
        clicks: previous.clicks || 0,
        _countedInList: previous._countedInList || false
      };
    });
    localStorage.removeItem('jetfood_business_profiles_v1');
    app.replaceRestaurants(rows);
    setCloudNotice('اتصال مشترک جت‌فود برقرار است؛ فهرست مجموعه‌ها و ساعات کاری از پایگاه داده آنلاین خوانده می‌شود.', 'ok');
    return true;
  }

  function isAdminClaim(user) {
    const role = user?.app_metadata?.role;
    return ['global_admin', 'city_admin', 'organization'].includes(role);
  }

  async function validateSignedInUser(user) {
    if (!user || !isAdminClaim(user)) throw new Error('این حساب هنوز نقش مدیریتی جت‌فود ندارد.');
    const { data: profile, error } = await client
      .from('profiles')
      .select('id,role,city_id,is_active')
      .eq('id', user.id)
      .maybeSingle();
    if (error) throw error;
    if (!profile || !profile.is_active || profile.role !== user.app_metadata.role) {
      throw new Error('نقش حساب در پروفایل جت‌فود با مجوز ورود هماهنگ نیست.');
    }
    currentProfile = profile;
    return profile;
  }

  function openDashboard(email) {
    document.getElementById('demoAdminTitle').textContent = 'ورود مدیریت جت‌فود';
    document.getElementById('demoAdminPhoneLabel').textContent = email || 'حساب مدیریت';
    loginBox.classList.add('hidden');
    dashboard.classList.remove('hidden');
    const heading = dashboard.querySelector('.demo-admin-heading p');
    if (heading) heading.textContent = 'حساب مدیریت به پایگاه داده مستقل جت‌فود متصل است.';
    const mode = dashboard.querySelector('.demo-mode');
    if (mode) mode.textContent = '● اتصال آنلاین';
    app.render();
  }

  async function signIn(email, password) {
    errorBox.textContent = 'در حال بررسی حساب...';
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw error;
    currentSession = data.session;
    await validateSignedInUser(data.user);
    openDashboard(email);
    await loadSharedOrganizations();
  }

  if (emailInput) {
    emailInput.type = 'email';
    emailInput.inputMode = 'email';
    emailInput.autocomplete = 'username';
    emailInput.placeholder = 'ایمیل حساب مدیریت';
    emailInput.removeAttribute('maxlength');
    const label = emailInput.closest('label');
    if (label) label.querySelector('span').textContent = 'ایمیل حساب مدیریت';
    const oldHelp = loginBox.querySelector('.demo-muted');
    if (oldHelp) oldHelp.textContent = 'ورود واقعی با حسابی انجام می‌شود که در Supabase Auth ساخته و به نقش مدیریتی جت‌فود مجهز شده باشد.';
    if (!document.getElementById('demoAdminPassword')) {
      const passwordLabel = document.createElement('label');
      passwordLabel.className = 'demo-field';
      passwordLabel.innerHTML = '<span>رمز عبور</span><input id="demoAdminPassword" type="password" autocomplete="current-password" required placeholder="رمز عبور حساب">';
      loginForm.insertBefore(passwordLabel, errorBox);
    }
    const submit = loginForm.querySelector('button[type="submit"]');
    if (submit) submit.textContent = 'ورود امن به پنل';
  }

  loginForm?.addEventListener('submit', async event => {
    event.preventDefault();
    event.stopImmediatePropagation();
    const email = (emailInput?.value || '').trim();
    const password = document.getElementById('demoAdminPassword')?.value || '';
    if (!email || !password) {
      errorBox.textContent = 'ایمیل و رمز عبور را وارد کن.';
      return;
    }
    const submit = loginForm.querySelector('button[type="submit"]');
    if (submit) submit.disabled = true;
    try {
      await signIn(email, password);
      errorBox.textContent = '';
    } catch (error) {
      console.error('JetFood sign-in failed:', error);
      await client.auth.signOut();
      currentSession = null;
      currentProfile = null;
      errorBox.textContent = error.message || 'ورود انجام نشد؛ اطلاعات حساب را بررسی کن.';
    } finally {
      if (submit) submit.disabled = false;
    }
  }, true);

  document.getElementById('adminLogout')?.addEventListener('click', async () => {
    await client.auth.signOut();
    currentSession = null;
    currentProfile = null;
  }, true);

  async function saveOrganization(formData, selectedFiles, existing) {
    if (!currentSession || !currentProfile) throw new Error('برای ذخیره مشترک، ابتدا با حساب واقعی مدیریت جت‌فود وارد شو.');
    const { data: city, error: cityError } = await client
      .from('cities').select('id').eq('name', formData.city).eq('is_active', true).maybeSingle();
    if (cityError) throw cityError;
    if (!city) throw new Error('این شهر در فهرست شهرهای فعال جت‌فود ثبت نشده است.');

    const payload = {
      city_id: city.id,
      name: formData.name,
      type: formData.type,
      categories: formData.categories,
      description: formData.description,
      phone: formData.phone,
      address: formData.address,
      website: formData.website,
      image_url: formData.imageUrl,
      image_gallery: formData.imageGallery,
      is_active: formData.active
    };

    let saved;
    if (existing?.dbId) {
      const result = await client.from('organizations').update(payload).eq('id', existing.dbId).select('id').single();
      if (result.error) throw result.error;
      saved = result.data;
    } else {
      const result = await client.from('organizations').insert(payload).select('id').single();
      if (result.error) throw result.error;
      saved = result.data;
    }

    let gallery = formData.imageGallery.slice();
    if (selectedFiles.length) {
      const uploaded = [];
      for (const file of selectedFiles) {
        const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
        const token = (window.crypto?.randomUUID?.() || (Date.now() + '-' + Math.random().toString(36).slice(2)));
        const path = saved.id + '/' + token + '.' + ext;
        const { error: uploadError } = await client.storage.from(CONFIG.bucket).upload(path, file, {
          cacheControl: '3600', upsert: false, contentType: file.type
        });
        if (uploadError) throw uploadError;
        const { data: publicData } = client.storage.from(CONFIG.bucket).getPublicUrl(path);
        uploaded.push(publicData.publicUrl);
      }
      gallery = uploaded;
      const imageUpdate = await client.from('organizations')
        .update({ image_url: gallery[0] || '', image_gallery: gallery })
        .eq('id', saved.id);
      if (imageUpdate.error) throw imageUpdate.error;
    }

    const weeklyHours = formData.hours.map((day, index) => ({
      organization_id: saved.id,
      day_of_week: index,
      is_closed: !!day.closed,
      slots: Array.isArray(day.slots) ? day.slots : [],
      timezone: 'Asia/Tehran'
    }));
    const hoursResult = await client.from('organization_hours')
      .upsert(weeklyHours, { onConflict: 'organization_id,day_of_week' });
    if (hoursResult.error) throw hoursResult.error;
    await loadSharedOrganizations();
  }

  const businessForm = document.getElementById('businessEditorForm');
  businessForm?.addEventListener('submit', async event => {
    event.preventDefault();
    event.stopImmediatePropagation();
    const error = document.getElementById('businessEditorError');
    const button = document.getElementById('saveBusinessButton');
    const selectedFiles = Array.from(document.getElementById('businessImageFiles')?.files || []);
    const name = document.getElementById('businessName').value.trim();
    const type = document.getElementById('businessType').value;
    const categories = Array.from(document.querySelectorAll('#businessCategoryChecks input:checked')).map(item => item.value);
    const city = document.getElementById('businessCity').value.trim();
    const phone = document.getElementById('businessPhone').value.trim();
    const address = document.getElementById('businessAddress').value.trim();
    const website = document.getElementById('businessWebsite').value.trim();
    const imageUrl = document.getElementById('businessImage').value.trim();
    const description = document.getElementById('businessDescription').value.trim();
    const active = document.getElementById('businessActive').checked;
    const hours = app.collectHours();
    const existing = app.getRestaurants().find(item => item.id === app.getEditingBusinessId()) || null;
    if (!name || !city) { error.textContent = 'نام مجموعه و شهر را وارد کن.'; return; }
    if (!categories.length) { error.textContent = 'حداقل یک دسته‌بندی انتخاب کن.'; return; }
    if (website && !/^https?:\/\//i.test(website)) { error.textContent = 'لینک سایت باید با http:// یا https:// شروع شود.'; return; }
    if (imageUrl && !/^https?:\/\//i.test(imageUrl)) { error.textContent = 'لینک تصویر باید با http:// یا https:// شروع شود.'; return; }
    if (selectedFiles.length > 8 || selectedFiles.some(file => !file.type.startsWith('image/'))) {
      error.textContent = 'حداکثر ۸ تصویر معتبر انتخاب کن.'; return;
    }
    const imageGallery = existing?.imageGallery?.filter(url => /^https?:\/\//i.test(url)) || [];
    const formData = {
      name: name.slice(0, 80), type, categories, city: city.slice(0, 40),
      phone: phone.slice(0, 25), address: address.slice(0, 180), website,
      imageUrl: imageUrl || (existing?.image && /^https?:\/\//i.test(existing.image) ? existing.image : ''),
      imageGallery, description: description.slice(0, 500), active, hours
    };
    button.disabled = true;
    button.textContent = 'در حال ذخیره در پایگاه داده...';
    error.textContent = '';
    try {
      await saveOrganization(formData, selectedFiles, existing);
      app.closeBusinessEditor();
      app.render();
      app.setAdminTab('restaurants');
    } catch (err) {
      console.error('JetFood organization save failed:', err);
      error.textContent = err.message || 'ذخیره اطلاعات انجام نشد.';
    } finally {
      button.disabled = false;
      button.textContent = 'ذخیره اطلاعات مجموعه';
    }
  }, true);

  document.getElementById('adminRestaurantList')?.addEventListener('click', async event => {
    const toggle = event.target.closest('[data-toggle-restaurant]');
    const remove = event.target.closest('[data-delete-restaurant]');
    if (!toggle && !remove) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!currentSession || !currentProfile) {
      alert('برای تغییر وضعیت یا حذف مجموعه، ابتدا با حساب مدیریت واقعی جت‌فود وارد شو.');
      return;
    }
    const dataId = (toggle || remove).dataset.toggleRestaurant || (toggle || remove).dataset.deleteRestaurant;
    const item = app.getRestaurants().find(row => row.id === Number(dataId));
    if (!item?.dbId) return;
    try {
      if (toggle) {
        const result = await client.from('organizations').update({ is_active: !item.active }).eq('id', item.dbId);
        if (result.error) throw result.error;
      } else {
        if (!confirm('مجموعه «' + item.name + '» و ساعات کاری آن حذف شود؟')) return;
        const result = await client.from('organizations').delete().eq('id', item.dbId);
        if (result.error) throw result.error;
      }
      await loadSharedOrganizations();
      app.render();
    } catch (err) {
      alert(err.message || 'عملیات انجام نشد.');
    }
  }, true);

  async function initialize() {
    const { data } = await client.auth.getSession();
    currentSession = data?.session || null;
    if (currentSession?.user) {
      try {
        await validateSignedInUser(currentSession.user);
        openDashboard(currentSession.user.email || 'حساب مدیریت');
      } catch (error) {
        console.warn('Stored JetFood session is not authorized:', error);
        await client.auth.signOut();
        currentSession = null;
        currentProfile = null;
      }
    }
    await loadSharedOrganizations();
    client.channel('jetfood-public-data')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'organizations' }, loadSharedOrganizations)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'organization_hours' }, loadSharedOrganizations)
      .subscribe();
  }

  client.auth.onAuthStateChange((_event, session) => {
    currentSession = session;
    if (!session) currentProfile = null;
  });
  initialize().catch(error => {
    console.error('JetFood initialization failed:', error);
    setCloudNotice('راه‌اندازی اتصال جت‌فود کامل نشد. اتصال اینترنت و تنظیمات پروژه را بررسی کن.', 'error');
  });
})();
