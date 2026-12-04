'use strict';
let activeEdit = null;
const hasChanges = edit => edit.controls.some(({control, initial}) => (control.type === 'checkbox' ? String(control.checked) : control.value) !== initial);
window.addEventListener('beforeunload', event => { if (activeEdit && hasChanges(activeEdit)) { event.preventDefault(); event.returnValue = ''; } });
// Forms use a constrained Autotask select. Search filters options, never creates a customer.
function customerSearch(select) {
  if (!select || select.disabled) return;
  const search = document.createElement('input'); search.type = 'search'; search.placeholder = 'Find Autotask customer'; search.setAttribute('aria-label', 'Search Bill to customers');
  search.addEventListener('input', () => { const q = search.value.toLowerCase(); for (const option of select.options) option.hidden = !option.selected && !option.text.toLowerCase().includes(q); });
  select.before(search);
}
document.querySelectorAll('select[name="billToCustomerId"]').forEach(customerSearch);
document.querySelectorAll('.table-wrap table').forEach(table => {
  const message = document.createElement('div'); message.className = 'inline-message'; message.hidden = true; message.setAttribute('role', 'status'); table.closest('.table-wrap').before(message);
  function notify(text, error = false) { message.hidden = false; message.textContent = text; message.classList.toggle('error', error); message.setAttribute('role', error ? 'alert' : 'status'); }
  table.addEventListener('click', async event => {
    const link = event.target.closest('tbody th a[href^="/record?id="]');
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (activeEdit) { notify('Save or cancel the current row before editing another.', true); return; }
    const row = link.closest('tr'), recordCell = link.closest('th');
    const edit = {row, controls: [], originals: new Map(), link, saving: false, form: null}; activeEdit = edit;
    notify('Loading row editor…');
    try {
      const response = await fetch(link.href, {headers: {'Accept': 'text/html'}});
      if (!response.ok) throw new Error('Could not load this row. Check your sign-in and try again.');
      const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
      const source = doc.querySelector('form[action="/record"]');
      if (!source) throw new Error('Your session may have expired. Refresh and sign in again.');
      if (activeEdit !== edit) return;
      const form = document.createElement('form'); form.id = 'inline-record-form'; form.className = 'inline-form'; form.action = '/record'; form.method = 'post'; edit.form = form;
      message.before(form);
      const meta = {};
      for (const name of ['id','category','version']) meta[name] = source.elements.namedItem(name)?.value || '';
      const originalBilling = source.elements.namedItem('billingChecked')?.checked || false;
      const cells = new Map([...row.cells].map((cell, i) => [cell.dataset.column || table.tHead.rows[0].cells[i]?.dataset.column, cell]));
      const billing = !table.getAttribute('aria-label');
      const ops = {'Ticket':'ticket','Agreement':'agreement','Route':'routing','Committed':'committed','Consumed':'consumed','Billed':'billed','Check':'billingChecked'};
      for (const header of table.tHead.rows[0].cells) {
        const id = header.dataset.column, cell = cells.get(id);
        if (!cell || id === 'record') continue;
        const label = header.querySelector('a')?.textContent.replace(/\s*[↑↓]$/, '').trim() || header.childNodes[0]?.textContent.trim();
        const name = header.dataset.recordField || (billing ? ops[label] : label === 'Status' ? 'status' : label === 'Bill to' && source.elements.namedItem('billToCustomerId') ? 'billToCustomerId' : 'f_' + id);
        const original = name && source.elements.namedItem(name);
        if (!original || original.disabled || original.readOnly) continue;
        const control = original.cloneNode(true); control.value = original.value;
        if (control.type === 'checkbox') control.checked = original.checked;
        control.setAttribute('form', form.id); control.setAttribute('aria-label', label + ' ' + meta.id);
        control.classList.add('inline-input');
        edit.originals.set(cell, [...cell.childNodes]); cell.replaceChildren(control); cell.classList.add('inline-cell');
        if (name === 'billToCustomerId') customerSearch(control);
        edit.controls.push({control, initial: control.type === 'checkbox' ? String(control.checked) : control.value});
      }
      edit.originals.set(recordCell, [...recordCell.childNodes]);
      const title = document.createElement('span'); title.textContent = meta.id; title.className = 'inline-record-id';
      const save = document.createElement('button'); save.type = 'submit'; save.setAttribute('form', form.id); save.className = 'button primary'; save.textContent = 'Save'; save.setAttribute('aria-label', 'Save ' + meta.id);
      const cancel = document.createElement('button'); cancel.type = 'button'; cancel.className = 'button'; cancel.textContent = 'Cancel'; cancel.setAttribute('aria-label', 'Cancel ' + meta.id);
      const full = document.createElement('a'); full.href = link.href; full.textContent = 'Full details'; full.className = 'inline-full';
      const buttons = document.createElement('div'); buttons.className = 'inline-actions'; buttons.append(save, cancel);
      recordCell.replaceChildren(title, buttons, full); row.classList.add('inline-editing');
      function cancelEdit() {
        if (edit.saving) return;
        for (const [cell, children] of edit.originals) { cell.replaceChildren(...children); cell.classList.remove('inline-cell'); }
        row.classList.remove('inline-editing'); form.remove(); activeEdit = null; message.hidden = true; link.focus();
      }
      cancel.addEventListener('click', cancelEdit);
      row.addEventListener('keydown', function onKey(event) {
        if (activeEdit !== edit) { row.removeEventListener('keydown', onKey); return; }
        if (event.key === 'Escape') { event.preventDefault(); cancelEdit(); }
        if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); form.requestSubmit(); }
      });
      form.addEventListener('submit', async event => {
        event.preventDefault(); if (edit.saving || !form.reportValidity()) return;
        const payload = new URLSearchParams(meta);
        // Only changed cells are posted. Hidden or untouched imported fields are preserved.
        const billControl = edit.controls.find(x => x.control.name === 'billingChecked')?.control;
        if (billControl ? billControl.checked : originalBilling) payload.set('billingChecked', '1');
        for (const {control, initial} of edit.controls) {
          if (control.name === 'billingChecked') continue;
          if (control.value !== initial) payload.set(control.name, control.value);
        }
        edit.saving = true; save.disabled = cancel.disabled = true;
        edit.controls.forEach(x => { x.control.disabled = true; }); notify('Saving ' + meta.id + '…');
        try {
          const result = await fetch('/record', {method:'POST', body:payload, headers:{Accept:'text/html'}});
          const html = await result.text();
          if (result.ok && result.redirected) { activeEdit = null; location.reload(); return; }
          const errorDoc = new DOMParser().parseFromString(html, 'text/html');
          const alert = errorDoc.querySelector('[role="alert"]');
          const errors = [...(alert?.querySelectorAll('li') || [])].map(item => item.textContent.trim());
          const error = errors.length ? errors.join(' ') : alert?.textContent.trim();
          if (result.status === 409) throw new Error('This record changed in another session. Your entries remain here. Cancel and reopen the row to review the latest version before saving.');
          throw new Error(error || 'The row was not confirmed saved. Check your sign-in or connection, then reopen the record to verify before retrying.');
        } catch (error) { notify(error.message, true); }
        finally { edit.saving = false; save.disabled = cancel.disabled = false; edit.controls.forEach(x => { x.control.disabled = false; }); }
      });
      notify('Editing ' + meta.id + '. Tab moves between cells. Save commits this row; Cancel or Escape discards edits. '+(source.elements.namedItem('billToCustomerId')?.disabled?' Bill to requires the customer directory connection.':''));
      edit.controls.find(({control}) => !control.closest('td').hidden)?.control.focus();
    } catch (error) { for(const [cell,children] of edit.originals){cell.replaceChildren(...children);cell.classList.remove('inline-cell');}row.classList.remove('inline-editing');edit.form?.remove(); activeEdit = null; notify(error.message, true); }
  });
  document.addEventListener('click', event => {
    if (!activeEdit || !hasChanges(activeEdit) || activeEdit.saving) return;
    const target = event.target.closest('a[href]');
    if (!target || target === activeEdit.link) return;
    event.preventDefault(); notify('Save or cancel your row before navigating away.', true);
  });
});
