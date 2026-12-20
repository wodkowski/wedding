(() => {
  const config = window.WEDDING_CONFIG;
  document.querySelectorAll('[data-couple]').forEach(el => el.textContent = config.couple);
  document.querySelectorAll('[data-location]').forEach(el => el.textContent = config.location);
  const date = new Date(config.weddingDate);
  document.querySelectorAll('[data-wedding-date]').forEach(el => el.textContent = date.toLocaleDateString('pl-PL', {day:'numeric',month:'long',year:'numeric',timeZone:'Europe/Warsaw'}));
  function tick() {
    const total = Math.max(0,Math.floor((date.getTime()-Date.now())/1000));
    const values = {days:Math.floor(total/86400),hours:Math.floor(total/3600)%24,minutes:Math.floor(total/60)%60,seconds:total%60};
    Object.entries(values).forEach(([key,value]) => document.getElementById(key).textContent = String(value).padStart(2,'0'));
  }
  tick(); setInterval(tick,1000);
  const form = document.getElementById('rsvp-form');
  const list = document.getElementById('people-list');
  const status = document.getElementById('form-status');
  const dialog = document.getElementById('feedback-dialog');
  const reviewDialog = document.getElementById('review-dialog');
  const reviewPeople = document.getElementById('review-people');
  const confirmButton = document.getElementById('review-confirm');
  const stayDialog = document.getElementById('stay-dialog');
  let pendingStayCard = null;
  let stayDeclined = false;
  const roomPartners = new Map();
  const usesStay = card => valueOf(card,'attendance') === 'yes' && valueOf(card,'stay') === 'yes';
  function unpair(card) {
    const partner = roomPartners.get(card);
    roomPartners.delete(card);
    if (partner && roomPartners.get(partner) === card) roomPartners.delete(partner);
  }
  function pair(card,partner) {
    unpair(card);
    if (!partner) return;
    unpair(partner);
    roomPartners.set(card,partner); roomPartners.set(partner,card);
  }
  let pendingReview = null;
  let sending = false;
  const submitButton = form.querySelector('button[type=submit]');
  const addPersonButton = document.getElementById('add-person');
  const removePersonButton = document.getElementById('remove-person');
  const stateNotice = document.getElementById('save-notice');
  let saved = false;
  let counter = 0;
  const cards = () => Array.from(list.querySelectorAll('.person-card'));
  const field = (card,name) => card.querySelector(`[data-field="${name}"]:checked`) || card.querySelector(`[data-field="${name}"]`);
  const valueOf = (card,name) => {
    const el = field(card,name);
    if (name === 'stay') return el.checked ? 'no' : 'yes';
    return el.type === 'radio' && !el.checked ? '' : el.value;
  };
  function feedback(kind,text,buttonText='Rozumiem',summary=null) {
    status.className = kind;
    status.textContent = text;
    if (summary) {
      const intro = document.createElement('p');
      intro.className = 'feedback-intro';
      intro.textContent = text;
      const stats = document.createElement('dl');
      stats.className = 'feedback-stats';
      [
        ['Osób w zgłoszeniu',summary.total],
        ['Potwierdziło przybycie',summary.attending]
      ].forEach(([label,value]) => {
        const tile = document.createElement('div');
        const term = document.createElement('dt');
        term.textContent = label;
        const count = document.createElement('dd');
        const number = document.createElement('strong');
        number.textContent = value;
        count.append(number);
        tile.append(term,count);
        stats.append(tile);
      });
      const outro = document.createElement('p');
      outro.className = 'feedback-outro';
      outro.textContent = 'Do zobaczenia na weselu!';
      status.replaceChildren(intro,stats,outro);
    }
    dialog.dataset.kind = kind;
    document.getElementById('feedback-close').textContent = buttonText;
    document.getElementById('feedback-title').textContent = kind === 'success' ? 'Dziękujemy za odpowiedź!' : 'Nie udało się potwierdzić zapisu';
    document.getElementById('feedback-icon').textContent = kind === 'success' ? '♡' : '!';
    if (!dialog.open) dialog.showModal();
  }
  document.getElementById('feedback-close').addEventListener('click',() => dialog.close());
  function updateFieldError(el) {
    const invalid = !el.disabled && el.willValidate && !el.validity.valid;
    const group = el.type === 'radio' ? el.closest('[data-radio-group]') : null;
    const message = document.getElementById(`${group ? group.id : el.id}-error`);
    const targets = group ? group.querySelectorAll(`[data-field="${el.dataset.field}"]`) : [el];
    targets.forEach(input => {
      input.classList.toggle('is-error',invalid);
      if (invalid) { input.classList.remove('is-saved'); input.setAttribute('aria-invalid','true'); }
      else input.removeAttribute('aria-invalid');
    });
    if (group) group.classList.toggle('is-error',invalid);
    if (message) {
      message.hidden = !invalid;
      message.textContent = invalid ? (group ? 'Wybierz jedną z odpowiedzi' : el.validity.customError ? el.validationMessage : el.required && !el.value.trim() ? 'Pole nie może być puste' : el.validationMessage) : '';
    }
  }
  // Zdarzenie invalid nie bąbelkuje: przechwytujemy je dla wszystkich pól i kart.
  form.addEventListener('invalid',event => updateFieldError(event.target),true);
  function markDirty(target) {
    form.querySelectorAll('.is-saved').forEach(el => el.classList.remove('is-saved'));
    if (saved) stateNotice.textContent = 'Masz niezapisane zmiany. Wyślij wszystkie odpowiedzi ponownie.';
    stateNotice.classList.remove('is-confirmed');
    saved = false;
  }
  function sync() {
    const current = cards();
    for (const [card,partner] of roomPartners) {
      if (!current.includes(card) || !current.includes(partner) || !usesStay(card) || !usesStay(partner)) unpair(card);
    }
    addPersonButton.hidden = false;
    removePersonButton.hidden = current.length <= 1;
    current.forEach((card,index) => {
      card.querySelector('[data-person-title]').textContent = `Gość ${index+1}`;
      card.querySelector('[data-remove]').hidden = index === 0;
      const details = card.querySelector('[data-person-details]');
      const attending = valueOf(card,'attendance') === 'yes';
      details.hidden = !attending;
      details.querySelectorAll('input,select').forEach(el => {
        el.disabled = !attending;
        if (el.disabled) updateFieldError(el);
      });
      ['firstName','lastName'].forEach(name => {
        const el = field(card,name);
        el.setCustomValidity(el.value && !el.value.trim() ? 'Wpisz imię lub nazwisko, nie same spacje.' : '');
      });
      const email = field(card,'email');
      const phone = field(card,'phone');
      const missingContact = !email.value.trim() && !phone.value.trim();
      email.required = phone.required = missingContact;
      email.setCustomValidity(missingContact ? 'Podaj e-mail lub numer telefonu.' : '');
      const digits = phone.value.replace(/\D/g,'');
      phone.setCustomValidity(missingContact ? 'Podaj e-mail lub numer telefonu.' : phone.value.trim() && (!/^[+\d\s().-]+$/.test(phone.value) || digits.length < 7 || digits.length > 15) ? 'Podaj poprawny numer telefonu (7–15 cyfr).' : '');
      [email,phone].forEach(el => { if (el.classList.contains('is-error')) updateFieldError(el); });
      const roomChoice = card.querySelector('[data-room-choice]');
      const roomHelp = card.querySelector('[data-room-help]');
      const stays = attending && valueOf(card,'stay') === 'yes';
      const shared = card.querySelector('[data-field="room"][value="shared"]');
      const own = card.querySelector('[data-field="room"][value="own"]');
      const candidates = current.filter(other => other !== card && usesStay(other));
      const partner = roomPartners.get(card);
      const picker = card.querySelector('[data-room-partner]');
      roomChoice.hidden = current.length < 2 || !stays;
      shared.disabled = !stays || !candidates.length;
      own.disabled = !stays;
      shared.checked = Boolean(partner);
      own.checked = !partner;
      picker.replaceChildren(...candidates.map(other => {
        const option = document.createElement('option');
        option.value = other.dataset.key;
        const name = [valueOf(other,'firstName'),valueOf(other,'lastName')].filter(Boolean).join(' ');
        option.textContent = 'Gość '+(current.indexOf(other)+1)+(name ? ' — '+name : '');
        return option;
      }));
      if (partner) picker.value = partner.dataset.key;
      picker.disabled = !partner || !stays;
      picker.closest('[data-partner-label]').hidden = !partner;
      card.querySelector('[data-shared-label]').textContent = partner ? 'Wspólny pokój z Gościem '+(current.indexOf(partner)+1) : 'Wspólny pokój';
      roomHelp.textContent = !candidates.length ? 'Wspólny pokój jest dostępny, gdy inny gość w zgłoszeniu korzysta z noclegu.' : 'Wybierz osobę do wspólnego pokoju. Jej odpowiedź zaktualizuje się automatycznie.';
    });
    const attendees = current.filter(card => valueOf(card,'attendance') === 'yes').length;
    document.getElementById('people-summary').textContent = `Osób w zgłoszeniu: ${current.length} · Potwierdza obecność: ${attendees}`;
  }
  function addPerson(focus=true) {
    const card = document.getElementById('person-template').content.firstElementChild.cloneNode(true);
    card.dataset.key = String(++counter);
    card.querySelectorAll('[data-radio-group]').forEach(group => {
      group.id = `person-${counter}-${group.dataset.radioGroup}`;
      const error = document.createElement('span');
      error.id = `${group.id}-error`; error.className = 'field-error'; error.hidden = true;
      group.append(error);
    });
    card.querySelectorAll('[data-field]').forEach(el => {
      el.name = `person-${counter}-${el.dataset.field}`;
      el.id = `person-${counter}-${el.dataset.field}${el.type === 'radio' ? '-'+el.value : ''}`;
      el.autocomplete = 'off';
      if (el.type === 'radio') {
        el.setAttribute('aria-describedby',`${el.closest('[data-radio-group]').id}-error`);
        return;
      }
      const error = document.createElement('span');
      error.id = `${el.id}-error`;
      error.className = 'field-error';
      error.hidden = true;
      el.insertAdjacentElement('afterend',error);
      el.setAttribute('aria-describedby',error.id);
    });
    const roomHelp = card.querySelector('[data-room-help]');
    roomHelp.id = `person-${counter}-room-help`;
    card.querySelectorAll('[data-field="room"]').forEach(el => el.setAttribute('aria-describedby',`${el.closest('[data-radio-group]').id}-error ${roomHelp.id}`));
    card.querySelector('[data-remove]').addEventListener('click',() => {
      markDirty(); card.remove(); sync();
      (cards().at(-1)?.querySelector('input') || addPersonButton).focus();
    });
    const previous = cards();
    list.append(card);
    if (previous.length === 1 && usesStay(previous[0])) pair(previous[0],card);
    markDirty(); sync();
    if (focus) field(card,'firstName').focus();
  }
  addPersonButton.addEventListener('click',() => addPerson());
  removePersonButton.addEventListener('click',() => {
    const current = cards();
    if (current.length <= 1) return;
    markDirty();
    current.at(-1).remove();
    sync();
    (removePersonButton.hidden ? addPersonButton : removePersonButton).focus();
  });
  function onEdit(event) {
    markDirty();
    if (event.type === 'input' && (event.target.dataset.field === 'room' || event.target.matches('[data-room-partner]'))) return;
    const card = event.target.closest('.person-card');
    if (event.target.dataset.field === 'room' && event.target.checked) {
      const partner = cards().find(other => other !== card && usesStay(other) && !roomPartners.has(other)) || cards().find(other => other !== card && usesStay(other));
      pair(card,event.target.value === 'shared' ? partner : null);
    }
    if (event.target.matches('[data-room-partner]')) pair(card,cards().find(other => other.dataset.key === event.target.value));
    if (event.target.dataset.field === 'stay' && event.target.value === 'no' && event.target.checked) {
      if (event.type === 'change') {
        pendingStayCard = event.target.closest('.person-card');
        stayDeclined = false;
        stayDialog.showModal();
      }
      return;
    }
    sync();
    if (event.target.classList.contains('is-error')) updateFieldError(event.target);
  }
  document.getElementById('stay-keep').addEventListener('click',() => stayDialog.close());
  document.getElementById('stay-decline').addEventListener('click',() => {
    stayDeclined = true;
    stayDialog.close();
  });
  stayDialog.addEventListener('close',() => {
    if (stayDeclined && pendingStayCard) unpair(pendingStayCard);
    if (pendingStayCard && !stayDeclined) {
      const yes = field(pendingStayCard,'stay');
      yes.checked = false;
      markDirty(); sync();
      updateFieldError(yes);
      yes.focus();
    }
    sync();
    pendingStayCard = null;
  });
  form.addEventListener('input',onEdit);
  form.addEventListener('change',onEdit);
  function serialize() {
    return cards().filter(card => !card.hidden).map(card => {
      const data = {};
      card.querySelectorAll('[data-field]').forEach(el => { if (el.dataset.field !== 'room' && !el.disabled && (el.type !== 'radio' || el.checked)) data[el.dataset.field] = el.dataset.field === 'stay' ? valueOf(card,'stay') : el.value; });
      const partner = roomPartners.get(card);
      data.sharedRoom = Boolean(partner);
      if (partner) data.roomWith = cards().indexOf(partner)+1;
      return data;
    });
  }
  function showReview(people) {
    const menus = {classic:'Klasyczne (z mięsem)',vegetarian:'Wegetariańskie',vegan:'Wegańskie',child:'Dziecięce'};
    const stays = {yes:'Tak',no:'Nie',unsure:'Jeszcze nie wiem'};
    const content = document.createDocumentFragment();
    people.forEach((person,index) => {
      const card = document.createElement('article');
      card.className = 'review-person';
      const heading = document.createElement('h3');
      heading.textContent = `Gość ${index+1}: ${person.firstName} ${person.lastName}`;
      const answers = document.createElement('dl');
      const attending = person.attendance === 'yes';
      [
        ['Obecność',attending ? 'Tak, będzie z nami' : 'Nie, nie może przyjść'],
        ['E-mail',person.email || 'Nie podano'],
        ['Telefon',person.phone || 'Nie podano'],
        ['Menu',attending ? menus[person.menu] : 'Nie dotyczy'],
        ['Nocleg',attending ? stays[person.stay] : 'Nie dotyczy'],
        ['Pokój',attending && person.stay === 'yes' ? person.sharedRoom ? `Wspólny z Gościem ${person.roomWith}` : 'Własny pokój' : 'Nie dotyczy'],
        ['Alergie',attending ? person.allergies || 'Brak informacji' : 'Nie dotyczy'],
        ['Uwagi',person.notes || 'Brak']
      ].forEach(([label,value]) => {
        const row = document.createElement('div');
        const term = document.createElement('dt');
        term.textContent = label;
        const detail = document.createElement('dd');
        detail.textContent = value;
        row.append(term,detail);
        answers.append(row);
      });
      card.append(heading,answers);
      content.append(card);
    });
    reviewPeople.replaceChildren(content);
    document.getElementById('review-count').textContent = `Zgłoszonych osób: ${people.length} · Przybędzie: ${people.filter(person => person.attendance === 'yes').length}`;
    pendingReview = people;
    reviewDialog.showModal();
    reviewPeople.scrollTop = 0;
  }
  document.getElementById('review-edit').addEventListener('click',() => reviewDialog.close());
  reviewDialog.addEventListener('close',() => { pendingReview = null; });
  confirmButton.addEventListener('click',() => {
    if (!pendingReview || sending) return;
    const people = pendingReview;
    pendingReview = null;
    reviewDialog.close();
    sendPeople(people);
  });
  form.addEventListener('submit',event => {
    event.preventDefault();
    if (sending || reviewDialog.open) return;
    if (!form.reportValidity()) return;
    showReview(serialize());
  });
  async function sendPeople(people) {
    if (sending) return;
    sending = true;
    form.querySelectorAll('.is-error').forEach(el => { el.classList.remove('is-error'); el.removeAttribute('aria-invalid'); });
    form.querySelectorAll('.is-saved').forEach(el => el.classList.remove('is-saved'));
    saved = false;
    stateNotice.textContent = '';
    stateNotice.classList.remove('is-confirmed');
    if (!config.appsScriptUrl) { sending = false; feedback('error','To wersja pokazowa. Organizatorzy muszą jeszcze podłączyć Arkusze Google.'); return; }
    const controls = Array.from(form.querySelectorAll('input,select,textarea,button'));
    const previousDisabled = controls.map(el => el.disabled);
    const originalText = submitButton.textContent;
    controls.forEach(el => el.disabled = true);
    submitButton.textContent = 'Zapisujemy wszystkie odpowiedzi…';
    try {
      const response = await fetch(config.appsScriptUrl,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({version:8,people}),redirect:'follow',signal:AbortSignal.timeout(30000)});
      if (!response.ok) throw new Error('HTTP');
      const result = await response.json();
      if (result.version !== 8 || result.code === 'VERSION' || result.code === 'SETUP') {
        feedback('error','Formularz wymaga aktualizacji skryptu Google przez organizatorów. Nie mamy potwierdzenia zapisu tej grupy.'); return;
      }
      if (result.code === 'FIELDS') {
        const card = cards()[result.personIndex];
        if (card) (result.fields || []).forEach(name => {
          const el = field(card,name);
          if (el) { el.classList.add('is-error'); el.setAttribute('aria-invalid','true'); }
        });
        feedback('error',`Gość ${result.personIndex+1}: uzupełnij wymagane odpowiedzi i podaj przynajmniej e-mail lub telefon. Przy potwierdzonej obecności wybierz menu i nocleg.`);
        return;
      }
      if (!result.ok || result.count !== people.length) throw new Error('Missing confirmation');
      form.querySelectorAll('.is-saved').forEach(el => el.classList.remove('is-saved'));
      controls.forEach((el,index) => {
        if (previousDisabled[index] || el.tagName === 'BUTTON') return;
        const filled = ['checkbox','radio'].includes(el.type) ? el.checked : (el.value || '').trim() !== '';
        if (filled) el.classList.add('is-saved');
      });
      saved = true;
      stateNotice.textContent = 'Twoje odpowiedzi zostały nam przekazane. Dziękujemy.';
      stateNotice.classList.add('is-confirmed');
      const attendingCount = people.filter(person => person.attendance === 'yes').length;
      const anyoneAttending = attendingCount > 0;
      const message = anyoneAttending
        ? 'Wszystkie odpowiedzi są zapisane.'
        : 'Dziękujemy za przekazanie odpowiedzi. Bardzo nam przykro, że nie będziemy mogli świętować razem. Będzie nam Was brakowało. Przesyłamy dużo ciepła i mamy nadzieję, że wkrótce spotkamy się przy innej okazj.';
      feedback('success',message,anyoneAttending ? 'Do zobaczenia!' : 'Dziękujemy',anyoneAttending ? {total:result.count,attending:attendingCount} : null);
    } catch {
      feedback('error','Nie otrzymaliśmy potwierdzenia zapisu. Dane pozostają w formularzu. Spróbuj ponownie z tymi samymi danymi lub skontaktuj się z nami.');
    } finally {
      sending = false;
      controls.forEach((el,index) => el.disabled = previousDisabled[index]);
      submitButton.textContent = originalText;
      sync();
    }
  }
  addPerson(false);
  addPersonButton.disabled = false;
  submitButton.disabled = false;
})();
