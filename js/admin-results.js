(() => {
  const requestedType = new URLSearchParams(location.search).get('type');
  const isTestResultsPage = /publish-test-results\.html$/i.test(location.pathname);
  const resultType = requestedType === 'test' || isTestResultsPage ? 'test' : 'exam';
  const apiBase = resultType === 'test' ? '/api/admin/test-results' : '/api/admin/results';
  const pendingBody = document.getElementById('pendingResultsBody');
  const historyBody = document.getElementById('publishedResultsBody');
  const approvedBody = document.getElementById('approvedResultsBody');
  const notice = document.getElementById('resultsNotice');
  const preview = document.getElementById('resultPreview');
  if (!pendingBody || !window.SAMSApi) return;

  const cell = (row, value) => { const td = document.createElement('td'); td.textContent = value ?? '—'; row.appendChild(td); return td; };
  const actionButton = (label, action, id, style = '') => {
    const button = document.createElement('button'); button.type = 'button'; button.textContent = label; button.className = `btn btn-small ${style}`;
    button.addEventListener('click', () => action(id)); return button;
  };
  const showNotice = (message, isError = false) => { notice.textContent = message; notice.style.color = isError ? '#b42318' : '#167647'; };
  const showPreview = result => {
    if (window.SAMSReport) {
      preview.innerHTML = '<div class="result-preview-wrap">' + window.SAMSReport.render(result, { logoUrl: '../assets/images/logo.jpeg' }) + '</div>';
    } else {
      const data = result.payload || result.result || result;
      preview.textContent = JSON.stringify(data, null, 2);
    }
    document.getElementById('resultPreviewDialog').showModal();
  };
  async function review(id, decision) {
    const note = decision === 'reject' ? window.prompt('Reason for returning this result to the teacher (optional):') : '';
    if (decision === 'reject' && note === null) return;
    try {
      await window.SAMSApi.request(`${apiBase}/${encodeURIComponent(id)}/review`, { method: 'POST', body: { decision, note: note || '' } });
      showNotice(window.SAMSApi.backendConfigured ? (decision === 'approve' ? 'Result approved. You can now publish it.' : 'Result returned to the teacher.') : (decision === 'approve' ? 'Result approved in this browser. You can now publish it.' : 'Result returned in this browser preview.'));
      await loadResults();
    } catch (error) { showNotice(error.message, true); }
  }
  async function publish(id) {
    if (!window.confirm('Publish this approved result to the student portal?')) return;
    try {
      await window.SAMSApi.request(`${apiBase}/${encodeURIComponent(id)}/publish`, { method: 'POST', body: {} });
      showNotice(window.SAMSApi.backendConfigured ? 'Result published successfully.' : 'Result published in this browser preview.'); await loadResults();
    } catch (error) { showNotice(error.message, true); }
  }
  function renderPending(items) {
    pendingBody.replaceChildren();
    if (!items.length) { const row = pendingBody.insertRow(); const td = row.insertCell(); td.colSpan = 7; td.textContent = 'No results are currently waiting for review.'; return; }
    items.forEach(item => {
      const row = pendingBody.insertRow();
      cell(row, item.student?.name || item.studentName); cell(row, item.student?.admissionNumber || item.admissionNumber);
      cell(row, `${item.student?.classLevel || item.classLevel || '—'} ${item.student?.classArm || item.classArm || ''}`.trim());
      cell(row, item.academic?.session || item.session); cell(row, item.academic?.term || item.term); cell(row, item.status || 'pending review');
      const actions = row.insertCell(); actions.append(actionButton('Preview', () => showPreview(item), item.id, 'btn-light'), actionButton('Approve', id => review(id, 'approve'), item.id, 'btn-primary'), actionButton('Reject', id => review(id, 'reject'), item.id, 'btn-outline'));
    });
  }
  function renderApproved(items) {
    approvedBody.replaceChildren();
    if (!items.length) { const row = approvedBody.insertRow(); const td = row.insertCell(); td.colSpan = 6; td.textContent = 'No approved results are waiting to be published.'; return; }
    items.forEach(item => {
      const row = approvedBody.insertRow(); cell(row, item.student?.name || item.studentName); cell(row, item.student?.admissionNumber || item.admissionNumber);
      cell(row, `${item.student?.classLevel || item.classLevel || '—'} ${item.student?.classArm || item.classArm || ''}`.trim());
      cell(row, item.academic?.session || item.session); cell(row, item.academic?.term || item.term);
      const actions = row.insertCell(); actions.append(actionButton('Preview', () => showPreview(item), item.id, 'btn-light'), actionButton('Publish to student', publish, item.id, 'btn-primary'));
    });
  }
  function renderHistory(items) {
    historyBody.replaceChildren();
    if (!items.length) { const row = historyBody.insertRow(); const td = row.insertCell(); td.colSpan = 6; td.textContent = 'No published results yet.'; return; }
    items.forEach(item => {
      const row = historyBody.insertRow(); cell(row, item.student?.name || item.studentName); cell(row, item.student?.admissionNumber || item.admissionNumber);
      cell(row, `${item.student?.classLevel || item.classLevel || '—'} ${item.student?.classArm || item.classArm || ''}`.trim());
      cell(row, item.academic?.session || item.session); cell(row, item.academic?.term || item.term); cell(row, item.publishedAt ? new Date(item.publishedAt).toLocaleDateString() : 'Published');
    });
  }
  async function loadResults() {
    showNotice('Loading submitted ' + (resultType === 'test' ? 'test' : 'examination') + ' results…');
    try {
      const [pending, approved, published] = await Promise.all([
        window.SAMSApi.request(`${apiBase}?status=pending_review`),
        window.SAMSApi.request(`${apiBase}?status=approved`),
        window.SAMSApi.request(`${apiBase}?status=published`)
      ]);
      renderPending(pending.items || pending.results || []);
      renderApproved(approved.items || approved.results || []);
      renderHistory(published.items || published.results || []);
      showNotice(window.SAMSApi.backendConfigured
        ? (resultType === 'test' ? 'Test' : 'Examination') + ' results are up to date.'
        : 'Preview mode: results are stored in this browser only.');
    } catch (error) {
      showNotice(`${error.message} Configure the SAMS backend API before reviewing submissions.`, true);
      renderPending([]); renderApproved([]); renderHistory([]);
    }
  }
  document.getElementById('refreshResults')?.addEventListener('click', loadResults);
  document.getElementById('closeResultPreview')?.addEventListener('click', () => document.getElementById('resultPreviewDialog').close());
  loadResults();
})();
