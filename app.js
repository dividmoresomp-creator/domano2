const firebaseConfig = {
  apiKey: "AIzaSyBYwTn-uJAMD1-b-oK7jLvWGFhvR_p11Y4",
  authDomain: "domeno-fb01c.firebaseapp.com",
  projectId: "domeno-fb01c",
  storageBucket: "domeno-fb01c.firebasestorage.app",
  messagingSenderId: "1098934055020",
  appId: "1:1098934055020:web:c52f2e4b08d44245492849"
};

firebase.initializeApp(firebaseConfig);
var db = firebase.firestore();
var tournamentDoc = db.collection('tournaments').doc('domino-main');

var AUTH = { user: 'admin', pass: '1234' };
var state = {
  players: [],
  groups: {},
  standings: {},
  matches: {},
  knockout: {}
};

var isLoadingFromFirebase = false;
var manualGrouping = {
  active: false,
  groups: {},
  availablePlayers: []
};

function loadFromFirestore() {
  isLoadingFromFirebase = true;
  tournamentDoc.get().then(function(doc) {
    if (doc.exists) {
      var data = doc.data();
      state.players = data.players || [];
      state.groups = data.groups || {};
      state.standings = data.standings || {};
      state.matches = data.matches || {};
      state.knockout = data.knockout || {};
    }
    isLoadingFromFirebase = false;
    renderPlayersList();
  }).catch(function(error) {
    console.error('Error loading:', error);
    isLoadingFromFirebase = false;
  });
}

function saveToFirestore() {
  if (isLoadingFromFirebase) return;
  tournamentDoc.set({
    players: state.players,
    groups: state.groups,
    standings: state.standings,
    matches: state.matches,
    knockout: state.knockout,
    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
  }).catch(function(error) {
    console.error('Error saving:', error);
  });
}

tournamentDoc.onSnapshot(function(doc) {
  if (!isLoadingFromFirebase && doc.exists) {
    var data = doc.data();
    state.players = data.players || [];
    state.groups = data.groups || {};
    state.standings = data.standings || {};
    state.matches = data.matches || {};
    state.knockout = data.knockout || {};

    if (document.getElementById('players-list')) renderPlayersList();
    if (document.getElementById('org-groups')) renderGroupsOrg();
    if (document.getElementById('org-brackets')) renderBracketsOrg();
    if (document.getElementById('audience-groups')) renderAudience();
  }
});

function saveAll() {
  saveToFirestore();
}

function show(id) {
  var pages = document.querySelectorAll('[id^="page-"]');
  for (var i = 0; i < pages.length; i++) {
    pages[i].classList.add('hidden');
  }
  document.getElementById(id).classList.remove('hidden');
}

function goHome() {
  show('page-main');
}

function enterOrganizer() {
  show('page-login');
}

function enterAudience() {
  show('page-audience');
  renderAudience();
}

function doLogin() {
  var u = document.getElementById('login-user').value.trim();
  var p = document.getElementById('login-pass').value.trim();
  if (u === AUTH.user && p === AUTH.pass) {
    show('page-org');
    renderOrganizer();
  } else {
    alert('بيانات الدخول غلط');
  }
}

function addPlayer() {
  var v = document.getElementById('player-input').value.trim();
  if (!v) return;
  if (state.players.indexOf(v) !== -1) {
    alert('اللاعب موجود');
    return;
  }
  state.players.push(v);
  document.getElementById('player-input').value = '';
  saveAll();
  renderPlayersList();
}

function renderPlayersList() {
  var wrap = document.getElementById('players-list');
  if (!wrap) return;
  wrap.innerHTML = '';
  
  for (var i = 0; i < state.players.length; i++) {
    var el = document.createElement('div');
    el.className = 'tag';
    el.innerHTML = '<span>🎲 ' + state.players[i] + '</span> <button class="ghost" onclick="removePlayer(' + i + ')">حذف</button>';
    wrap.appendChild(el);
  }
}

function removePlayer(i) {
  state.players.splice(i, 1);
  saveAll();
  renderPlayersList();
}

function getGroupCount() {
  return Object.keys(state.groups).length;
}

function runGroupsDraw() {
  var groupSize = parseInt(document.getElementById('group-size').value);
  
  if (state.players.length < groupSize) {
    alert('سجل ' + groupSize + ' لاعبين على الأقل');
    return;
  }
  
  var shuffled = state.players.slice().sort(function() {
    return Math.random() - 0.5;
  });
  
  state.groups = {};
  var groupIndex = 0;
  for (var i = 0; i < shuffled.length; i += groupSize) {
    state.groups[groupIndex] = shuffled.slice(i, i + groupSize);
    groupIndex++;
  }
  
  createStandingsAndMatches();
  saveAll();
  renderGroupsOrg();
  renderAudience();
  alert('تم عمل القرعة وإنشاء جدول المباريات');
}

// ========== التوزيع اليدوي ==========
function startManualGrouping() {
  var groupSize = parseInt(document.getElementById('group-size').value);
  
  if (state.players.length < 2) {
    alert('سجل لاعبين على الأقل');
    return;
  }
  
  manualGrouping.active = true;
  manualGrouping.groups = {};
  manualGrouping.availablePlayers = state.players.slice();
  
  renderManualGroupingUI();
}

function renderManualGroupingUI() {
  var container = document.getElementById('manual-grouping-container');
  if (!container) return;
  
  container.innerHTML = '';
  container.style.display = 'block';
  
  var card = document.createElement('div');
  card.className = 'card';
  card.style.background = '#0a1929';
  card.style.border = '2px solid var(--accent)';
  
  var html = '<h3 style="color: var(--accent);">🎯 التوزيع اليدوي للمجموعات</h3>';
  
  // اللاعبين المتاحين
  html += '<div style="margin-bottom: 20px;">';
  html += '<h4>اللاعبين المتاحين (' + manualGrouping.availablePlayers.length + '):</h4>';
  html += '<div class="row" style="background: #00000033; padding: 10px; border-radius: 8px;">';
  
  if (manualGrouping.availablePlayers.length === 0) {
    html += '<div class="muted" style="font-size: 14px;">تم توزيع جميع اللاعبين ✓</div>';
  } else {
    for (var i = 0; i < manualGrouping.availablePlayers.length; i++) {
      html += '<div class="tag" style="background: var(--cyan);">';
      html += '<span>🎲 ' + manualGrouping.availablePlayers[i] + '</span>';
      html += '</div>';
    }
  }
  
  html += '</div></div>';
  
  // المجموعات
  var groupKeys = Object.keys(manualGrouping.groups).sort(function(a, b) { return parseInt(a) - parseInt(b); });
  
  for (var gi = 0; gi < groupKeys.length; gi++) {
    var gKey = groupKeys[gi];
    var group = manualGrouping.groups[gKey];
    
    html += '<div style="margin: 15px 0; padding: 15px; background: #ffffff08; border-radius: 10px; border: 1px solid #ffffff15;">';
    html += '<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">';
    html += '<h4 style="margin: 0;">المجموعة ' + (parseInt(gKey) + 1) + ' (' + group.length + ' لاعبين)</h4>';
    html += '<button class="danger" style="padding: 6px 12px; font-size: 12px;" onclick="deleteManualGroup(' + gKey + ')">حذف المجموعة</button>';
    html += '</div>';
    
    html += '<div class="row">';
    for (var pi = 0; pi < group.length; pi++) {
      html += '<div class="tag">';
      html += '<span>🎲 ' + group[pi] + '</span>';
      html += '<button class="ghost" style="padding: 4px 8px; font-size: 11px;" onclick="removeFromManualGroup(' + gKey + ',' + pi + ')">✖</button>';
      html += '</div>';
    }
    html += '</div>';
    
    if (manualGrouping.availablePlayers.length > 0) {
      html += '<div style="margin-top: 10px;">';
      html += '<select id="add-player-to-' + gKey + '" style="width: 200px;">';
      html += '<option value="">اختر لاعب للإضافة</option>';
      for (var api = 0; api < manualGrouping.availablePlayers.length; api++) {
        html += '<option value="' + manualGrouping.availablePlayers[api] + '">' + manualGrouping.availablePlayers[api] + '</option>';
      }
      html += '</select>';
      html += '<button onclick="addToManualGroup(' + gKey + ')" style="margin-right: 8px;">إضافة للمجموعة</button>';
      html += '</div>';
    }
    
    html += '</div>';
  }
  
  // أزرار التحكم
  html += '<div class="row" style="margin-top: 20px; gap: 10px;">';
  html += '<button class="secondary" onclick="addNewManualGroup()">➕ إضافة مجموعة جديدة</button>';
  
  if (manualGrouping.availablePlayers.length === 0) {
    html += '<button onclick="confirmManualGrouping()" style="background: var(--success);">✓ تأكيد التوزيع وإنشاء الجداول</button>';
  }
  
  html += '<button class="ghost" onclick="cancelManualGrouping()">إلغاء</button>';
  html += '</div>';
  
  card.innerHTML = html;
  container.appendChild(card);
}

function addNewManualGroup() {
  var newIndex = Object.keys(manualGrouping.groups).length;
  manualGrouping.groups[newIndex] = [];
  renderManualGroupingUI();
}

function addToManualGroup(groupIndex) {
  var select = document.getElementById('add-player-to-' + groupIndex);
  var playerName = select.value;
  
  if (!playerName) {
    alert('اختر لاعب أولاً');
    return;
  }
  
  var idx = manualGrouping.availablePlayers.indexOf(playerName);
  if (idx !== -1) {
    manualGrouping.availablePlayers.splice(idx, 1);
    manualGrouping.groups[groupIndex].push(playerName);
    renderManualGroupingUI();
  }
}

function removeFromManualGroup(groupIndex, playerIndex) {
  var player = manualGrouping.groups[groupIndex][playerIndex];
  manualGrouping.groups[groupIndex].splice(playerIndex, 1);
  manualGrouping.availablePlayers.push(player);
  renderManualGroupingUI();
}

function deleteManualGroup(groupIndex) {
  if (!confirm('هل تريد حذف هذه المجموعة؟ سيتم إرجاع اللاعبين للقائمة المتاحة.')) return;
  
  var group = manualGrouping.groups[groupIndex];
  manualGrouping.availablePlayers = manualGrouping.availablePlayers.concat(group);
  delete manualGrouping.groups[groupIndex];
  
  // إعادة ترتيب المجموعات
  var newGroups = {};
  var keys = Object.keys(manualGrouping.groups).sort(function(a, b) { return parseInt(a) - parseInt(b); });
  for (var i = 0; i < keys.length; i++) {
    newGroups[i] = manualGrouping.groups[keys[i]];
  }
  manualGrouping.groups = newGroups;
  
  renderManualGroupingUI();
}

function confirmManualGrouping() {
  if (manualGrouping.availablePlayers.length > 0) {
    alert('يجب توزيع جميع اللاعبين أولاً');
    return;
  }
  
  var groupKeys = Object.keys(manualGrouping.groups);
  if (groupKeys.length === 0) {
    alert('يجب إنشاء مجموعة واحدة على الأقل');
    return;
  }
  
  // التحقق من أن كل مجموعة فيها لاعبين
  for (var i = 0; i < groupKeys.length; i++) {
    if (manualGrouping.groups[groupKeys[i]].length < 2) {
      alert('كل مجموعة يجب أن تحتوي على لاعبين على الأقل');
      return;
    }
  }
  
  // نسخ المجموعات إلى الحالة الرئيسية
  state.groups = JSON.parse(JSON.stringify(manualGrouping.groups));
  
  createStandingsAndMatches();
  
  // إنهاء وضع التوزيع اليدوي
  manualGrouping.active = false;
  manualGrouping.groups = {};
  manualGrouping.availablePlayers = [];
  
  document.getElementById('manual-grouping-container').style.display = 'none';
  
  saveAll();
  renderGroupsOrg();
  renderAudience();
  alert('تم التوزيع اليدوي وإنشاء جدول المباريات بنجاح! ✓');
}

function cancelManualGrouping() {
  if (!confirm('هل تريد إلغاء التوزيع اليدوي؟')) return;
  
  manualGrouping.active = false;
  manualGrouping.groups = {};
  manualGrouping.availablePlayers = [];
  
  document.getElementById('manual-grouping-container').style.display = 'none';
}

function createStandingsAndMatches() {
  state.standings = {};
  var groupKeys = Object.keys(state.groups);
  
  for (var gi = 0; gi < groupKeys.length; gi++) {
    var gKey = groupKeys[gi];
    var g = state.groups[gKey];
    state.standings[gKey] = [];
    for (var pi = 0; pi < g.length; pi++) {
      state.standings[gKey].push({
        name: g[pi],
        played: 0,
        win: 0,
        draw: 0,
        lose: 0,
        pts: 0
      });
    }
  }
  
  state.matches = {};
  for (var gi = 0; gi < groupKeys.length; gi++) {
    var gKey = groupKeys[gi];
    var g = state.groups[gKey];
    var pairs = [];
    for (var i = 0; i < g.length; i++) {
      for (var j = i + 1; j < g.length; j++) {
        pairs.push({
          player1: g[i],
          player2: g[j],
          result: null,
          played: false
        });
      }
    }
    state.matches[gKey] = pairs;
  }
  
  state.knockout = {};
}

function sortGroup(arr) {
  return arr.slice().sort(function(A, B) {
    if (B.pts !== A.pts) return B.pts - A.pts;
    if (B.win !== A.win) return B.win - A.win;
    return A.name.localeCompare(B.name, 'ar');
  });
}

function rebuildStandings() {
  state.standings = {};
  var groupKeys = Object.keys(state.groups);
  
  for (var gi = 0; gi < groupKeys.length; gi++) {
    var gKey = groupKeys[gi];
    var g = state.groups[gKey];
    state.standings[gKey] = [];
    for (var pi = 0; pi < g.length; pi++) {
      state.standings[gKey].push({
        name: g[pi],
        played: 0,
        win: 0,
        draw: 0,
        lose: 0,
        pts: 0
      });
    }
  }
  
  var matchKeys = Object.keys(state.matches);
  for (var gi = 0; gi < matchKeys.length; gi++) {
    var gKey = matchKeys[gi];
    var groupMatches = state.matches[gKey];
    
    for (var mi = 0; mi < groupMatches.length; mi++) {
      var m = groupMatches[mi];
      if (m.played && m.result !== null) {
        var standing = state.standings[gKey];
        var P1 = null;
        var P2 = null;
        
        for (var si = 0; si < standing.length; si++) {
          if (standing[si].name === m.player1) P1 = standing[si];
          if (standing[si].name === m.player2) P2 = standing[si];
        }
        
        if (!P1 || !P2) continue;
        
        P1.played++;
        P2.played++;
        
        if (m.result === 1) {
          P1.win++;
          P2.lose++;
          P1.pts += 1;
        } else if (m.result === 0) {
          P2.win++;
          P1.lose++;
          P2.pts += 1;
        } else {
          P1.draw++;
          P2.draw++;
          P1.pts += 0.5;
          P2.pts += 0.5;
        }
      }
    }
  }
  
  saveAll();
}

function renderGroupsOrg() {
  var host = document.getElementById('org-groups');
  if (!host) return;
  host.innerHTML = '';
  
  if (getGroupCount() === 0) {
    host.innerHTML = '<div class="muted">لا توجد مجموعات بعد — قم بالقرعة</div>';
    return;
  }
  
  var groupKeys = Object.keys(state.groups).sort(function(a, b) {
    return parseInt(a) - parseInt(b);
  });
  
  for (var gi = 0; gi < groupKeys.length; gi++) {
    var gKey = groupKeys[gi];
    var sorted = sortGroup(state.standings[gKey] || []);
    
    var c = document.createElement('div');
    c.className = 'card';
    
    var html = '<h3>المجموعة ' + (parseInt(gKey) + 1) + '</h3>';
    html += '<div class="table"><table><thead><tr>';
    html += '<th>اللاعب</th><th>لعب</th><th>فوز</th><th>تعادل</th><th>خسارة</th><th>نقاط</th>';
    html += '</tr></thead><tbody>';
    
    for (var si = 0; si < sorted.length; si++) {
      var t = sorted[si];
      var rowClass = si === 0 ? 'rank-1' : si === 1 ? 'rank-2' : si === 2 ? 'rank-3' : '';
      html += '<tr class="' + rowClass + '">';
      html += '<td>' + t.name + '</td>';
      html += '<td>' + t.played + '</td>';
      html += '<td>' + t.win + '</td>';
      html += '<td>' + t.draw + '</td>';
      html += '<td>' + t.lose + '</td>';
      html += '<td><b>' + t.pts + '</b></td>';
      html += '</tr>';
    }
    
    html += '</tbody></table></div>';
    html += '<div style="margin-top:10px"><h4>جدول المباريات</h4>';
    
    var matches = state.matches[gKey] || [];
    if (matches.length === 0) {
      html += '<div class="muted" style="font-size:14px">لا توجد مباريات</div>';
    }
    
    for (var mi = 0; mi < matches.length; mi++) {
      var m = matches[mi];
      html += '<div class="pair" id="m-' + gKey + '-' + mi + '">';
      html += '<span>🎲 ' + m.player1 + '</span>';
      html += '<span class="vs">VS</span>';
      html += '<span>🎲 ' + m.player2 + '</span>';
      html += '<select id="m-' + gKey + '-' + mi + '-result" style="width:150px">';
      html += '<option value="">اختر النتيجة</option>';
      html += '<option value="1"' + (m.result === 1 ? ' selected' : '') + '>فوز ' + m.player1 + '</option>';
      html += '<option value="0.5"' + (m.result === 0.5 ? ' selected' : '') + '>تعادل</option>';
      html += '<option value="0"' + (m.result === 0 ? ' selected' : '') + '>فوز ' + m.player2 + '</option>';
      html += '</select>';
      html += '<button onclick="saveMatchResult(\'' + gKey + '\',' + mi + ')">' + (m.played ? 'تحديث' : 'حفظ') + '</button>';
      html += '<button class="ghost" onclick="clearMatchResult(\'' + gKey + '\',' + mi + ')">مسح نتيجة</button>';
      html += '</div>';
    }
    
    html += '</div>';
    c.innerHTML = html;
    host.appendChild(c);
  }
}

function saveMatchResult(gi, mi) {
  var m = state.matches[gi][mi];
  var resultValue = document.getElementById('m-' + gi + '-' + mi + '-result').value;
  
  if (resultValue === '') {
    alert('اختر النتيجة أولاً');
    return;
  }
  
  m.result = parseFloat(resultValue);
  m.played = true;
  
  rebuildStandings();
  renderGroupsOrg();
  renderAudience();
  saveAll();
}

function clearMatchResult(gi, mi) {
  if (!confirm('هل أنت متأكد من مسح نتيجة هذه المباراة؟')) return;
  
  var m = state.matches[gi][mi];
  m.result = null;
  m.played = false;
  
  rebuildStandings();
  renderGroupsOrg();
  renderAudience();
  saveAll();
}

function topTwoFromGroupIndex(gi) {
  var sorted = sortGroup(state.standings[gi] || []).slice(0, 2);
  var result = [];
  for (var i = 0; i < sorted.length; i++) {
    result.push(sorted[i].name);
  }
  return result;
}

function createKnockoutFromGroups() {
  if (getGroupCount() === 0) {
    alert('لا توجد مجموعات');
    return;
  }
  
  var qualified = [];
  var groupKeys = Object.keys(state.groups);
  for (var i = 0; i < groupKeys.length; i++) {
    var top = topTwoFromGroupIndex(groupKeys[i]);
    qualified = qualified.concat(top);
  }
  
  if (qualified.length < 2) {
    alert('المتأهلون أقل من اللازم');
    return;
  }
  
  var shuffled = qualified.sort(function() {
    return Math.random() - 0.5;
  });
  var pairs = [];
  
  for (var i = 0; i < shuffled.length; i += 2) {
    if (shuffled[i + 1]) {
      pairs.push({
        player1: shuffled[i],
        player2: shuffled[i + 1],
        result: null,
        winner: null
      });
    } else {
      pairs.push({
        player1: shuffled[i],
        player2: '(تأهل مباشر)',
        result: 1,
        winner: shuffled[i],
        autoAdvance: true
      });
    }
  }
  
  state.knockout.R2 = pairs;
  saveAll();
  renderBracketsOrg();
  renderAudience();
  alert('تم إنشاء الدور الثاني من المتأهلين');
}

function advanceKnockout(fromKey, toKey) {
  var from = state.knockout[fromKey];
  if (!from || from.length === 0) {
    alert('لا توجد مباريات في هذا الدور');
    return;
  }
  
  var winners = [];
  for (var i = 0; i < from.length; i++) {
    if (from[i].winner) {
      winners.push(from[i].winner);
    }
  }
  
  if (winners.length !== from.length) {
    alert('سجّل نتائج كل مباريات هذا الدور أولاً');
    return;
  }
  
  var shuffled = winners.sort(function() {
    return Math.random() - 0.5;
  });
  var next = [];
  
  for (var i = 0; i < shuffled.length; i += 2) {
    if (shuffled[i + 1]) {
      next.push({
        player1: shuffled[i],
        player2: shuffled[i + 1],
        result: null,
        winner: null
      });
    } else {
      next.push({
        player1: shuffled[i],
        player2: '(تأهل مباشر)',
        result: 1,
        winner: shuffled[i],
        autoAdvance: true
      });
    }
  }
  
  state.knockout[toKey] = next;
  saveAll();
  renderBracketsOrg();
  renderAudience();
  alert('تم إنشاء الدور التالي');
}

function skipR3ToSemiFinal() {
  var r2 = state.knockout.R2;
  if (!r2 || r2.length === 0) {
    alert('يجب إنشاء الدور الثاني أولاً');
    return;
  }
  
  var winners = [];
  for (var i = 0; i < r2.length; i++) {
    if (r2[i].winner) {
      winners.push(r2[i].winner);
    }
  }
  
  if (winners.length !== r2.length) {
    alert('سجّل نتائج كل مباريات الدور الثاني أولاً');
    return;
  }
  
  if (winners.length !== 4) {
    alert('يجب أن يكون عدد الفائزين 4 للذهاب لنصف النهائي مباشرة');
    return;
  }
  
  if (!confirm('هل تريد تخطي الدور الثالث والذهاب لنصف النهائي مباشرة؟')) return;
  
  var shuffled = winners.sort(function() {
    return Math.random() - 0.5;
  });
  
  state.knockout.SF = [
    {
      player1: shuffled[0],
      player2: shuffled[1],
      result: null,
      winner: null
    },
    {
      player1: shuffled[2],
      player2: shuffled[3],
      result: null,
      winner: null
    }
  ];
  
  saveAll();
  renderBracketsOrg();
  renderAudience();
  alert('تم تخطي الدور الثالث وإنشاء نصف النهائي مباشرة!');
}

function advanceFinals() {
  var sf = state.knockout.SF;
  if (!sf || sf.length === 0) {
    alert('لا يوجد نصف نهائي');
    return;
  }
  
  if (sf.length !== 2) {
    alert('نصف النهائي لازم يكون فيه مباراتين بالظبط');
    return;
  }
  
  for (var i = 0; i < sf.length; i++) {
    if (!sf[i].winner) {
      alert('سجل نتائج نصف النهائي أولاً');
      return;
    }
  }
  
  var winners = [];
  var losers = [];
  for (var i = 0; i < sf.length; i++) {
    winners.push(sf[i].winner);
    if (sf[i].winner === sf[i].player1) {
      losers.push(sf[i].player2);
    } else {
      losers.push(sf[i].player1);
    }
  }
  
  state.knockout.F = [{
    player1: winners[0],
    player2: winners[1],
    result: null,
    winner: null
  }];
  
  state.knockout.P3 = [{
    player1: losers[0],
    player2: losers[1],
    result: null,
    winner: null
  }];
  
  saveAll();
  renderBracketsOrg();
  renderAudience();
  alert('تم إنشاء النهائي ومباراة المركز الثالث');
}

function renderBracketsOrg() {
  var host = document.getElementById('org-brackets');
  if (!host) return;
  host.innerHTML = '';
  
  var order = [
    ['R2', 'الدور الثاني'],
    ['R3', 'الدور الثالث'],
    ['SF', 'نصف النهائي'],
    ['F', 'النهائي'],
    ['P3', 'مركز ثالث']
  ];
  
  for (var oi = 0; oi < order.length; oi++) {
    var k = order[oi][0];
    var label = order[oi][1];
    var list = state.knockout[k] || [];
    
    if (list.length === 0) continue;
    
    var card = document.createElement('div');
    card.className = 'card';
    var html = '<h4>' + label + '</h4>';
    
    for (var mi = 0; mi < list.length; mi++) {
      var m = list[mi];
      html += '<div class="pair">';
      html += '<span>🎲 ' + m.player1 + '</span>';
      html += '<span class="vs">VS</span>';
      html += '<span>🎲 ' + m.player2 + '</span>';
      
      if (m.autoAdvance) {
        html += '<span class="ok">✓ تأهل مباشر</span>';
      } else {
        html += '<select id="k-' + k + '-' + mi + '-result">';
        html += '<option value="">اختر الفائز</option>';
        html += '<option value="' + m.player1 + '"' + (m.winner === m.player1 ? ' selected' : '') + '>' + m.player1 + '</option>';
        html += '<option value="' + m.player2 + '"' + (m.winner === m.player2 ? ' selected' : '') + '>' + m.player2 + '</option>';
        html += '</select>';
        html += '<button onclick="saveKnockoutResult(\'' + k + '\',' + mi + ')">' + (m.winner ? 'تحديث' : 'حفظ') + '</button>';
      }
      
      if (m.winner) {
        html += '<span class="ok">🏆 ' + m.winner + '</span>';
      }
      
      html += '</div>';
    }
    
    card.innerHTML = html;
    host.appendChild(card);
  }
  
  if (host.innerHTML === '') {
    host.innerHTML = '<div class="muted">لا توجد أدوار إقصائية بعد</div>';
  }
}

function saveKnockoutResult(roundKey, matchIndex) {
  var select = document.getElementById('k-' + roundKey + '-' + matchIndex + '-result');
  var winner = select.value;
  
  if (!winner) {
    alert('اختر الفائز أولاً');
    return;
  }
  
  var match = state.knockout[roundKey][matchIndex];
  match.winner = winner;
  match.result = winner === match.player1 ? 1 : 0;
  
  saveAll();
  renderBracketsOrg();
  renderAudience();
}

function renderAudience() {
  renderAudienceGroups();
  renderAudienceBrackets();
}

function renderAudienceGroups() {
  var container = document.getElementById('audience-groups');
  if (!container) return;
  
  container.innerHTML = '';
  
  if (Object.keys(state.groups).length === 0) {
    container.innerHTML = '<div class="card"><div class="muted">لا توجد مجموعات بعد</div></div>';
    return;
  }
  
  var groupKeys = Object.keys(state.groups).sort(function(a, b) {
    return parseInt(a) - parseInt(b);
  });
  
  for (var gi = 0; gi < groupKeys.length; gi++) {
    var gKey = groupKeys[gi];
    var sorted = sortGroup(state.standings[gKey] || []);
    
    var card = document.createElement('div');
    card.className = 'card';
    
    var html = '<h3>المجموعة ' + (parseInt(gKey) + 1) + '</h3>';
    html += '<div class="table"><table><thead><tr>';
    html += '<th>الترتيب</th><th>اللاعب</th><th>لعب</th><th>فوز</th><th>تعادل</th><th>خسارة</th><th>نقاط</th>';
    html += '</tr></thead><tbody>';
    
    for (var si = 0; si < sorted.length; si++) {
      var s = sorted[si];
      var rankClass = si === 0 ? 'rank-1' : si === 1 ? 'rank-2' : si === 2 ? 'rank-3' : '';
      html += '<tr class="' + rankClass + '">';
      html += '<td>' + (si + 1) + '</td>';
      html += '<td>' + s.name + '</td>';
      html += '<td>' + s.played + '</td>';
      html += '<td>' + s.win + '</td>';
      html += '<td>' + s.draw + '</td>';
      html += '<td>' + s.lose + '</td>';
      html += '<td><b>' + s.pts + '</b></td>';
      html += '</tr>';
    }
    
    html += '</tbody></table></div>';
    card.innerHTML = html;
    container.appendChild(card);
  }
}

function renderAudienceBrackets() {
  var container = document.getElementById('audience-brackets');
  if (!container) return;
  
  container.innerHTML = '';
  
  var rounds = [
    ['R2', 'الدور الثاني'],
    ['R3', 'الدور الثالث'],
    ['SF', 'نصف النهائي'],
    ['F', 'النهائي 🏆'],
    ['P3', 'المركز الثالث 🥉']
  ];
  
  for (var oi = 0; oi < rounds.length; oi++) {
    var k = rounds[oi][0];
    var label = rounds[oi][1];
    var matches = state.knockout[k] || [];
    
    if (matches.length === 0) continue;
    
    var card = document.createElement('div');
    card.className = 'card';
    var html = '<h3>' + label + '</h3>';
    
    for (var mi = 0; mi < matches.length; mi++) {
      var m = matches[mi];
      html += '<div class="pair">';
      html += '<span>🎲 ' + m.player1 + '</span>';
      html += '<span class="vs">VS</span>';
      html += '<span>🎲 ' + m.player2 + '</span>';
      
      if (m.winner) {
        html += '<span class="ok">🏆 الفائز: ' + m.winner + '</span>';
      } else if (!m.autoAdvance) {
        html += '<span class="muted">⏳ قريباً</span>';
      }
      
      html += '</div>';
    }
    
    card.innerHTML = html;
    container.appendChild(card);
  }
  
  if (container.innerHTML === '') {
    container.innerHTML = '<div class="card"><div class="muted">لا توجد أدوار إقصائية بعد</div></div>';
  }
}

function renderOrganizer() {
  renderPlayersList();
  renderGroupsOrg();
  renderBracketsOrg();
}

function resetAll() {
  if (!confirm('تحذير: سيتم حذف جميع البيانات. هل أنت متأكد؟')) return;
  if (!confirm('تأكيد نهائي للحذف؟')) return;
  
  tournamentDoc.set({
    players: [],
    groups: {},
    standings: {},
    matches: {},
    knockout: {},
    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
  }).then(function() {
    state = {
      players: [],
      groups: {},
      standings: {},
      matches: {},
      knockout: {}
    };
    renderOrganizer();
    renderAudience();
    alert('تم حذف جميع البيانات');
  }).catch(function(error) {
    console.error('Error resetting:', error);
    alert('فشل حذف البيانات');
  });
}

window.addEventListener('DOMContentLoaded', function() {
  loadFromFirestore();
});