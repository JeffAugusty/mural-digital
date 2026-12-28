function escaparHTML(valor) {
    return String(valor || '').replace(/&/g, '&amp;').replace(/</g, '&lt;')
        .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
}

function formatarData(data) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data || '')) return data || '--';
    const [ano, mes, dia] = data.split('-');
    return `${dia}/${mes}/${ano}`;
}

export { escaparHTML, formatarData };
