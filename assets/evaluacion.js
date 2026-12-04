(function () {
  'use strict'
  var F = window.LORI_FORM
  var OVAS = [
    { code: 'OVA-DB-01', tema: 'Copia de seguridad y backup', act: ['Micro-Podcast', 'Mapa Conceptual', 'Quiz Interactivo'] },
    { code: 'OVA-DB-02', tema: 'Replicación en MySQL', act: ['Cómic Interactivo', 'Juego de Gamificación', 'Simulador Virtual Lab', 'Agente Socrático'] },
    { code: 'OVA-DB-03', tema: 'Creación de base de datos', act: ['Escape Room Virtual', 'Simulador Intuitivo', 'Agente Socrático'] },
    { code: 'OVA-DB-04', tema: 'Oracle: almacenamiento (tablespaces y datafiles)', act: ['Cómic Interactivo', 'Simulador Virtual Lab', 'Lectura Guiada', 'Estudio de Caso', 'Rúbrica de Autoevaluación', 'Quiz Interactivo'] },
    { code: 'OVA-DB-05', tema: 'Control de alta concurrencia en Azure SQL', act: ['Mapa Mental', 'Mapa Conceptual', 'Demo Animada', 'Diagrama de Framework'] },
    { code: 'OVA-DB-06', tema: 'Modelo de BD de una empresa de calzado', act: ['Cómic Interactivo', 'Lectura Interactiva', 'Demo Animada'] },
    { code: 'OVA-DB-07', tema: 'Apache Cassandra (NoSQL)', act: ['Simulador Intuitivo', 'Lectura Interactiva', 'Simulación Aplicada'] },
    { code: 'OVA-DB-08', tema: 'Errores de sintaxis en consultas SQL básicas', act: ['Cómic Interactivo', 'Mapa Conceptual'] },
    { code: 'OVA-DB-09', tema: 'Diseño lógico de bases de datos relacionales', act: ['Cómic Interactivo', 'Juego Drag & Drop', 'Video Teórico', 'Reto de Diseño', 'Quiz Interactivo'] },
    { code: 'OVA-DB-10', tema: 'Data warehousing y minería de datos', act: ['Cómic Interactivo', 'Lectura Interactiva', 'Lectura Guiada'] }
  ]
  // Modo prueba (?prueba=1): recorrido completo sin enviar nada a Google, con su propio almacenamiento.
  var PRUEBA = /[?&]prueba=1(&|$)/.test(location.search)
  var KEY = PRUEBA ? 'lori-evaluacion-prueba-v1' : 'lori-evaluacion-v1'
  var $ = function (id) { return document.getElementById(id) }

  // ---------- Estado (localStorage, con respaldo en memoria) ----------
  var state = { evaluador: {}, ovas: {} }
  try {
    var saved = JSON.parse(localStorage.getItem(KEY))
    if (saved && typeof saved === 'object') {
      state.evaluador = saved.evaluador || {}
      state.ovas = saved.ovas || {}
      state.orden = saved.orden
    }
  } catch (e) { /* sin almacenamiento: el avance dura mientras la pestaña esté abierta */ }
  var storageOk = true
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)) } catch (e) { storageOk = false }
    programarSubida()
  }

  // Orden aleatorio por evaluador (se sortea una vez y se conserva) para repartir
  // entre los OVA el efecto del cansancio y del aprendizaje durante la evaluación.
  var codes = OVAS.map(function (o) { return o.code })
  function ordenValido(o) {
    return Array.isArray(o) && o.length === codes.length && codes.every(function (c) { return o.indexOf(c) >= 0 })
  }
  if (!ordenValido(state.orden)) {
    var o = codes.slice()
    for (var i = o.length - 1; i > 0; i--) {
      var j = Math.floor(azar() * (i + 1)); var t = o[i]; o[i] = o[j]; o[j] = t
    }
    state.orden = o
    save()
  }
  var ORDEN
  function setOrden() { ORDEN = state.orden.map(function (c) { return OVAS[codes.indexOf(c)] }) }
  setOrden()
  function azar() {
    try { var a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] / 4294967296 } catch (e) { return Math.random() }
  }
  function ovaState(code) {
    if (!state.ovas[code]) { state.ovas[code] = { notas: {}, comentarios: {}, observaciones: '', enviado: null } }
    return state.ovas[code]
  }
  function calificados(code) {
    var s = state.ovas[code]
    if (!s) return 0
    return F.lori.filter(function (it) { return s.notas[it.n] }).length
  }
  function estado(code) {
    var s = state.ovas[code]
    if (s && s.enviado) return 'ok'
    if (calificados(code) > 0 || (s && s.observaciones)) return 'prog'
    return 'pend'
  }

  // ---------- Datos del evaluador ----------
  var evForm = $('evaluador')
  F.grados.forEach(function (g) {
    var o = document.createElement('option'); o.value = g; o.textContent = g
    evForm.grado.appendChild(o)
  })
  ;['email', 'nombre', 'grado', 'experiencia'].forEach(function (k) {
    if (state.evaluador[k] != null) evForm[k].value = state.evaluador[k]
    evForm[k].addEventListener('input', function () {
      state.evaluador[k] = evForm[k].value.trim()
      save(); renderEvaluadorEstado()
      if (k === 'email') programarCarga()
    })
  })
  function evaluadorFaltante() {
    var e = state.evaluador
    var falta = []
    if (!e.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.email)) falta.push('correo válido')
    if (!e.nombre) falta.push('nombre completo')
    if (!e.grado) falta.push('grado académico')
    if (e.experiencia === undefined || e.experiencia === '' || isNaN(Number(e.experiencia))) falta.push('años de experiencia')
    return falta
  }
  function renderEvaluadorEstado() {
    var falta = evaluadorFaltante()
    $('evaluador-estado').textContent = falta.length
      ? 'Falta completar: ' + falta.join(', ') + '.'
      : '✓ Datos completos. ' + (SYNC
        ? 'Su avance se guarda con su correo: puede continuar en otro navegador o computadora escribiendo el mismo correo.'
        : 'Se guardan en este navegador.' + (storageOk ? '' : ' (Este navegador no permite guardar: no cierre la pestaña.)'))
    if (syncMsg) $('evaluador-estado').textContent += ' ' + syncMsg
  }

  // ---------- Avance asociado al correo (servicio de Apps Script) ----------
  var SYNC = window.LORI_SYNC_URL || ''
  var syncMsg = ''
  var tCarga = null, tSubida = null, ultimoCargado = null
  function correoValido(m) { return !!m && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m) }
  function programarCarga() {
    clearTimeout(tCarga)
    var m = (state.evaluador.email || '').toLowerCase()
    if (!SYNC || !correoValido(m) || m === ultimoCargado) return
    tCarga = setTimeout(function () { cargar(m) }, 900)
  }
  function cargar(m) {
    ultimoCargado = m
    syncMsg = 'Buscando su avance…'; renderEvaluadorEstado()
    fetch(SYNC + '?email=' + encodeURIComponent(m) + (PRUEBA ? '&prueba=1' : ''))
      .then(function (r) { return r.json() })
      .then(function (d) {
        if (!d || !d.ok || (state.evaluador.email || '').toLowerCase() !== m) return
        aplicar(m, d.enviados || {}, d.borrador || {})
      })
      .catch(function () { syncMsg = '(No se pudo consultar su avance en línea; se usa el de este navegador.)'; renderEvaluadorEstado() })
  }
  function aplicar(m, env, bor) {
    if (state.dueno && state.dueno !== m) {
      // Otro evaluador en este navegador: se parte de su propio avance.
      state.ovas = {}
      state.evaluador = { email: state.evaluador.email }
      ;['nombre', 'grado', 'experiencia'].forEach(function (k) { evForm[k].value = '' })
    }
    state.dueno = m
    var perfil = env._perfil || bor.perfil || {}
    ;['nombre', 'grado', 'experiencia'].forEach(function (k) {
      if (perfil[k] != null && perfil[k] !== '' && !state.evaluador[k]) {
        state.evaluador[k] = String(perfil[k]); evForm[k].value = state.evaluador[k]
      }
    })
    if (ordenValido(bor.orden)) { state.orden = bor.orden; setOrden() }
    Object.keys(env).forEach(function (code) {
      if (code === '_perfil' || codes.indexOf(code) < 0) return
      var r = env[code], s = ovaState(code)
      if (!s.enviado || s.enviado < r.enviado) {
        s.notas = r.notas || {}; s.comentarios = r.comentarios || {}; s.observaciones = r.observaciones || ''
        s.enviado = r.enviado; s.mod = r.enviado
      }
    })
    var perdidos = []
    if (!PRUEBA) {
      codes.forEach(function (code) {
        var s = state.ovas[code]
        if (s && s.enviado && !env[code] && Date.now() - Date.parse(s.enviado) > 120000) {
          s.enviado = null; s.noLlego = true; s.mod = new Date().toISOString(); perdidos.push(code)
        }
      })
    }
    Object.keys(bor.ovas || {}).forEach(function (code) {
      if (codes.indexOf(code) < 0) return
      var b = bor.ovas[code], s = ovaState(code)
      if ((b.mod || '') > (s.mod || '')) {
        s.notas = b.notas || {}; s.comentarios = b.comentarios || {}; s.observaciones = b.observaciones || ''; s.mod = b.mod
      }
    })
    var n = OVAS.filter(function (o) { return estado(o.code) === 'ok' }).length
    var enCurso = OVAS.filter(function (o) { return estado(o.code) === 'prog' }).length
    syncMsg = (n || enCurso) ? 'Se recuperó su avance: ' + n + ' de 10 enviados' + (enCurso ? ' y ' + enCurso + ' en curso' : '') + '.' : ''
    if (perdidos.length) syncMsg += perdidos.length === 1
      ? ' Atención: ' + perdidos[0] + ' no llegó al formulario. Sus calificaciones siguen guardadas: ábralo y pulse «Enviar evaluación».'
      : ' Atención: ' + perdidos.join(', ') + ' no llegaron al formulario. Sus calificaciones siguen guardadas: ábralos y pulse «Enviar evaluación».'
    save()
    if (current) openOva(current); else renderGrid()
    renderEvaluadorEstado()
  }
  function programarSubida() {
    if (!SYNC) return
    clearTimeout(tSubida)
    tSubida = setTimeout(subir, 1500)
  }
  function subir() {
    var m = (state.evaluador.email || '').toLowerCase()
    if (!correoValido(m) || state.dueno !== m) return
    var ovas = {}
    Object.keys(state.ovas).forEach(function (code) {
      var s = state.ovas[code]
      if (s.mod && (!s.enviado || s.mod > s.enviado)) {
        ovas[code] = { notas: s.notas, comentarios: s.comentarios, observaciones: s.observaciones, mod: s.mod }
      }
    })
    var e = state.evaluador
    var body = JSON.stringify({ email: m, prueba: PRUEBA, orden: state.orden, ovas: ovas,
      perfil: { nombre: e.nombre || '', grado: e.grado || '', experiencia: e.experiencia || '' } })
    fetch(SYNC, { method: 'POST', mode: 'no-cors', body: body }).catch(function () {})
  }

  // ---------- Inicio: tarjetas ----------
  function renderGrid() {
    var grid = $('ova-grid')
    grid.innerHTML = ''
    ORDEN.forEach(function (o, idx) {
      var st = estado(o.code)
      var label = st === 'ok' ? '✓ Enviado' : (state.ovas[o.code] && state.ovas[o.code].noLlego) ? 'Reenviar · no llegó' : st === 'prog' ? 'En curso · ' + calificados(o.code) + '/9' : 'Pendiente'
      var card = document.createElement('article')
      card.className = 'card'
      card.innerHTML =
        '<h3><span class="pos" title="Orden en que le toca evaluarlo">' + (idx + 1) + '.</span> ' + o.code + ' <span class="badge ' + st + '">' + label + '</span></h3>' +
        '<p class="tema">' + esc(o.tema) + '</p>' +
        '<ul>' + o.act.map(function (a) { return '<li>' + esc(a) + '</li>' }).join('') + '</ul>' +
        '<div class="btns"><a class="btn" href="#/' + o.code + '">' + (st === 'ok' ? 'Ver o corregir' : st === 'prog' ? 'Continuar' : 'Evaluar') + '</a>' +
        '<a class="btn alt" href="videos/' + o.code + '.mp4" target="_blank" rel="noopener">Video</a></div>'
      grid.appendChild(card)
    })
    var n = OVAS.filter(function (o) { return estado(o.code) === 'ok' }).length
    $('progress-text').textContent = n + ' de ' + OVAS.length + ' enviados'
    $('progress-bar').style.width = (100 * n / OVAS.length) + '%'
  }

  // ---------- Rúbrica ----------
  var itemsBox = $('items')
  F.lori.forEach(function (it) {
    var div = document.createElement('div')
    div.className = 'item'
    div.id = 'item-' + it.n
    var name = 'n' + it.n
    var opts = it.opciones.map(function (op) {
      var na = op === 'No aplica'
      return '<label' + (na ? ' class="na" title="No aplica"' : '') + '><input type="radio" name="' + name + '" value="' + esc(op) + '"' +
        (na ? ' aria-label="No aplica"' : '') + '><span>' + (na ? 'N/A' : op) + '</span></label>'
    }).join('')
    div.innerHTML =
      '<fieldset><legend>' + it.n + '. ' + esc(it.titulo) + ' <span class="muted">(' + esc(it.en) + ')</span></legend>' +
      '<p class="res">' + esc(it.resumen) + '</p>' +
      '<div class="scale">' + opts + '</div></fieldset>' +
      '<details class="crit"><summary>Ver criterios de los niveles 5 y 1</summary>' +
      '<p><strong>Nivel 5:</strong> ' + esc(it.nivel5) + '</p><p><strong>Nivel 1:</strong> ' + esc(it.nivel1) + '</p></details>' +
      '<details class="com"><summary>Comentario <span class="muted">(opcional)</span></summary>' +
      '<textarea name="c' + it.n + '" rows="2" aria-label="Comentario sobre ' + esc(it.titulo) + '"></textarea></details>'
    itemsBox.appendChild(div)
  })

  var rub = $('rubrica')
  var current = null

  rub.addEventListener('change', function (e) {
    if (!current || e.target.type !== 'radio') return
    var n = e.target.name.slice(1)
    ovaState(current).notas[n] = e.target.value
    $('item-' + n).classList.remove('missing')
    if (!rub.querySelector('.item.missing')) $('envio-estado').textContent = ''
    touched(); save(); renderFaltan()
  })
  rub.addEventListener('input', function (e) {
    if (!current) return
    var s = ovaState(current)
    if (e.target.name === 'observaciones') s.observaciones = e.target.value
    else if (/^c\d$/.test(e.target.name)) s.comentarios[e.target.name.slice(1)] = e.target.value
    else return
    touched(); save()
  })
  function touched() {
    var s = ovaState(current)
    s.mod = new Date().toISOString()
    if (s.enviado && !s.editando) {
      s.editando = true
      showEnviado()
    }
  }

  function renderFaltan() {
    var n = calificados(current)
    var s = ovaState(current)
    var btn = $('enviar')
    $('faltan').textContent = n < 9 ? n + ' de 9 ítems calificados' : '9 de 9 ítems calificados'
    btn.textContent = s.enviado ? 'Reenviar corrección' : 'Enviar evaluación'
    btn.disabled = !!(s.enviado && !s.editando)
  }

  function showEnviado() {
    var s = ovaState(current)
    var box = $('enviado-aviso')
    if (!s.enviado) {
      box.hidden = !s.noLlego
      if (s.noLlego) { box.className = 'notice warn'; box.textContent = 'Este OVA figuraba como enviado, pero no llegó al formulario. Sus calificaciones siguen aquí: revise y pulse «Enviar evaluación».' }
      return
    }
    box.hidden = false
    box.className = 'notice ok'
    box.textContent = (PRUEBA ? '[Modo prueba: no se envió nada] ' : '') + (s.editando
      ? 'Este OVA ya se envió (' + fmtFecha(s.enviado) + '). Si reenvía, se registrará una nueva respuesta marcada como «[Corrección]» que reemplaza a la anterior.'
      : '✓ Evaluación enviada (' + fmtFecha(s.enviado) + '). Si cambia algo, podrá reenviarla como corrección.')
    renderFaltan()
  }

  function openOva(code) {
    var o = OVAS.filter(function (x) { return x.code === code })[0]
    if (!o) { location.hash = '#/'; return }
    current = code
    var s = ovaState(code)
    s.editando = false
    $('eval-code').textContent = o.code
    $('eval-tema').textContent = o.tema
    $('rubrica-code').textContent = o.code
    var url = 'ova/' + o.code + '/index.html'
    if ($('ova-frame').getAttribute('src') !== url) $('ova-frame').setAttribute('src', url)
    $('ova-frame').title = 'OVA ' + o.code + ': ' + o.tema
    $('eval-newtab').href = url
    $('eval-video').href = 'videos/' + o.code + '.mp4'
    // Volcar el estado guardado en el formulario
    rub.reset()
    F.lori.forEach(function (it) {
      $('item-' + it.n).classList.remove('missing')
      var v = s.notas[it.n]
      if (v) {
        var r = rub.querySelector('input[name="n' + it.n + '"][value="' + cssEsc(v) + '"]')
        if (r) r.checked = true
      }
      var c = s.comentarios[it.n] || ''
      rub['c' + it.n].value = c
      rub['c' + it.n].closest('details').open = !!c
    })
    rub.observaciones.value = s.observaciones || ''
    $('envio-estado').textContent = ''
    showEnviado(); renderFaltan()
    var i = ORDEN.indexOf(o)
    setPager($('prev-ova'), ORDEN[i - 1])
    setPager($('next-ova'), ORDEN[i + 1])
    $('eval-pos').textContent = (i + 1) + ' de ' + ORDEN.length
    document.title = o.code + ' · Evaluación LORI'
  }
  function setPager(a, o) {
    if (o) { a.href = '#/' + o.code; a.removeAttribute('aria-disabled'); a.textContent = a.id === 'prev-ova' ? '← ' + o.code : o.code + ' →' }
    else { a.removeAttribute('href'); a.setAttribute('aria-disabled', 'true') }
  }

  // ---------- Envío a Google Forms ----------
  function buildParams(code, correccion) {
    var s = ovaState(code), e = state.evaluador, E = F.entries
    var p = new URLSearchParams()
    var d = new Date()
    p.append('emailAddress', e.email)
    p.append('entry.' + E.nombre, e.nombre)
    p.append('entry.' + E.grado, e.grado)
    p.append('entry.' + E.experiencia, String(e.experiencia))
    p.append('entry.' + E.fecha + '_year', String(d.getFullYear()))
    p.append('entry.' + E.fecha + '_month', String(d.getMonth() + 1))
    p.append('entry.' + E.fecha + '_day', String(d.getDate()))
    p.append('entry.' + E.ova, code)
    F.lori.forEach(function (it) {
      p.append('entry.' + it.entry, s.notas[it.n])
      var c = (s.comentarios[it.n] || '').trim()
      if (c) p.append('entry.' + it.comentario, c)
    })
    var obs = (s.observaciones || '').trim()
    // Un reenvío crea otra fila en la hoja: se marca para descartar la anterior al analizar.
    if (correccion) obs = ('[Corrección] ' + obs).trim()
    if (obs) p.append('entry.' + E.observaciones, obs)
    p.append('fvv', '1')
    p.append('pageHistory', '0,1')
    return p
  }

  rub.addEventListener('submit', function (ev) {
    ev.preventDefault()
    if (!current) return
    var code = current
    var s = ovaState(code)
    var status = $('envio-estado')
    var faltaEv = evaluadorFaltante()
    if (faltaEv.length) {
      status.textContent = 'Antes de enviar, complete sus datos en la página de inicio: ' + faltaEv.join(', ') + '.'
      return
    }
    var faltan = F.lori.filter(function (it) { return !s.notas[it.n] })
    if (faltan.length) {
      faltan.forEach(function (it) { $('item-' + it.n).classList.add('missing') })
      status.textContent = 'Falta calificar: ' + faltan.map(function (it) { return it.n + '. ' + it.titulo }).join('; ') + '. Use «N/A» si no aplica.'
      var first = rub.querySelector('#item-' + faltan[0].n + ' input')
      $('item-' + faltan[0].n).scrollIntoView({ behavior: 'smooth', block: 'center' })
      if (first) first.focus({ preventScroll: true })
      return
    }
    var btn = $('enviar')
    btn.disabled = true
    status.textContent = 'Enviando…'
    var params = buildParams(code, !!s.enviado)
    // Google Forms no permite leer la respuesta (CORS); un error de red sí se detecta.
    var envio = PRUEBA
      ? new Promise(function (ok) { console.info('[modo prueba] no se envía:', params.toString()); setTimeout(ok, 400) })
      : fetch(F.action, { method: 'POST', mode: 'no-cors', body: params })
    envio
      .then(function () {
        s.enviado = new Date().toISOString()
        s.mod = s.enviado
        s.noLlego = false
        verificarEnvio(code, s.enviado, 1)
        s.editando = false
        save()
        status.textContent = ''
        renderGrid()
        if (current !== code) return
        showEnviado()
        var next = siguientePendiente(code)
        $('enviado-aviso').textContent += next ? ' Siguiente: ' + next.code + '.' : ' ¡Ha completado los 10 OVA, gracias!'
        if (next) {
          var a = document.createElement('a'); a.href = '#/' + next.code; a.textContent = ' Ir a ' + next.code + ' →'
          $('enviado-aviso').appendChild(a)
        }
        $('enviado-aviso').scrollIntoView({ behavior: 'smooth', block: 'nearest' })
      })
      .catch(function () {
        btn.disabled = false
        status.textContent = 'No se pudo enviar (¿sin conexión?). Sus respuestas siguen guardadas; vuelva a intentarlo.'
      })
  })
  function verificarEnvio(code, enviadoEn, intento) {
    if (!SYNC || PRUEBA) return
    setTimeout(function () {
      var m = (state.evaluador.email || '').toLowerCase()
      fetch(SYNC + '?email=' + encodeURIComponent(m))
        .then(function (r) { return r.json() })
        .then(function (d) {
          var r = d && d.ok && d.enviados && d.enviados[code]
          if (r && Date.parse(r.enviado) >= Date.parse(enviadoEn) - 120000) return
          if (intento < 3) { verificarEnvio(code, enviadoEn, intento + 1); return }
          var s = ovaState(code)
          if (s.enviado !== enviadoEn) return
          s.enviado = null; s.noLlego = true; s.mod = new Date().toISOString()
          save(); renderGrid()
          if (current === code) { showEnviado(); renderFaltan() }
          syncMsg = 'Atención: ' + code + ' no llegó al formulario. Sus calificaciones siguen guardadas: ábralo y vuelva a pulsar «Enviar evaluación».'
          renderEvaluadorEstado()
          if (current === code) $('envio-estado').textContent = syncMsg
        })
        .catch(function () {})
    }, intento === 1 ? 8000 : 15000)
  }
  function siguientePendiente(code) {
    var i = state.orden.indexOf(code)
    for (var k = 1; k <= ORDEN.length; k++) {
      var o = ORDEN[(i + k) % ORDEN.length]
      if (estado(o.code) !== 'ok') return o
    }
    return null
  }

  // ---------- Copia de respaldo CSV ----------
  $('descargar').addEventListener('click', function () {
    var head = ['Correo', 'Nombre', 'Grado', 'Experiencia', 'Orden', 'OVA', 'Enviado']
    F.lori.forEach(function (it) { head.push(it.formTitle, 'Comentarios ' + it.n) })
    head.push('Observaciones generales')
    var rows = [head]
    ORDEN.forEach(function (o, idx) {
      var s = state.ovas[o.code]
      if (!s) return
      var e = state.evaluador
      var r = [e.email, e.nombre, e.grado, e.experiencia, idx + 1, o.code, s.enviado || 'no']
      F.lori.forEach(function (it) { r.push(s.notas[it.n] || '', s.comentarios[it.n] || '') })
      r.push(s.observaciones || '')
      rows.push(r)
    })
    var csv = '\ufeff' + rows.map(function (r) {
      return r.map(function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"' }).join(',')
    }).join('\r\n')
    var a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    a.download = PRUEBA ? 'evaluacion-lori-PRUEBA.csv' : 'evaluacion-lori.csv'
    document.body.appendChild(a); a.click(); a.remove()
  })
  $('form-fallback').href = F.viewform

  // ---------- Rutas ----------
  function route() {
    var m = location.hash.match(/^#\/(OVA-DB-\d\d)$/)
    $('view-home').hidden = !!m
    $('view-eval').hidden = !m
    if (m) { openOva(m[1]) } else {
      current = null
      document.title = 'Evaluación LORI de OVA'
      renderGrid(); renderEvaluadorEstado()
    }
    window.scrollTo(0, 0)
  }
  window.addEventListener('hashchange', route)

  // ---------- Utilidades ----------
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] }) }
  function cssEsc(s) { return String(s).replace(/["\\]/g, '\\$&') }
  function fmtFecha(iso) {
    try { return new Date(iso).toLocaleString('es-PE', { dateStyle: 'medium', timeStyle: 'short' }) } catch (e) { return iso }
  }

  if (PRUEBA) {
    var ban = $('modo-prueba')
    ban.hidden = false
    $('reiniciar-prueba').addEventListener('click', function () {
      try { localStorage.removeItem(KEY) } catch (e) {}
      location.hash = '#/'; location.reload()
    })
  }

  // Correo ya guardado en este navegador: se registra como dueño y se consulta su avance.
  if (correoValido((state.evaluador.email || '').toLowerCase()) && !state.dueno) state.dueno = state.evaluador.email.toLowerCase()
  renderGrid(); renderEvaluadorEstado(); route()
  programarCarga()
})()
