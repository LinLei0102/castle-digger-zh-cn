// ==UserScript==
// @name         Castle Digger 简体中文补丁（硬编码文案）
// @namespace    castle-digger-zh-cn
// @version      1.0.0
// @description  补上 Castle Digger 里没进 LOCALES JSON、数据 mod 覆盖不到的那几处英文（拖拽提示条"Adventure party / Build / Forage / Work"、城堡改名标题、mod 面板报错等）
// @match        https://castle-digger.com/*
// @run-at       document-idle
// @grant        none
// ==/UserScript==
(function () {
  'use strict';

  // 整句精确替换：文本节点去掉首尾空白后完全相等才替换，避免误伤
  const EXACT = new Map([
    // 鼠标拖拽提示条（scripts/cursor-enrichment-providers.js 里硬编码）
    ['Adventure party', '冒险队'],
    ['Start digging', '开始挖掘'],
    ['Build speed', '建造速度'],
    ['Build', '建造'],
    ['Forage', '采集'],
    ['Work', '工作'],
    ['Speed', '速度'],
    ['Amount', '数量'],
    ['the current adventurer', '当前冒险者'],
    // 城堡命名窗（ui-element-castle-namer.js）
    ['Select a name for your castle', '为你的城堡取个名字'],
    // 独立提示窗标题（ui-element-undocked-tooltip.js）
    ['Current Time', '当前时间'],
    // 生产/建筑提示（tooltips.js、building-special-*.js）
    ['Missing required building', '缺少所需建筑'],
    ['Full storage', '仓储已满'],
    ['No worker', '没有工人'],
    ['Storage occupied by different recipe', '仓储被另一种配方占用'],
    ['Talk to', '交谈：'],
    ['Invalid time', '时间无效'],
    // mod 面板与加载器（_game-data.js）会显示给玩家
    ['This URL is already in the list.', '这个链接已经在列表里了。'],
    ['Remove a mod before adding another one.', '请先删掉一个模组再添加。'],
    ['The file does not contain valid JSON.', '这个文件不是合法的 JSON。'],
    ['A mod pack may not list other packs.', '模组包不能嵌套模组包。'],
    ['Stylesheet loaded.', '样式表已载入。'],
    ['The stylesheet did not load in time.', '样式表没有及时载入。'],
    ['This is not a valid URL. Mods must be loaded via http:// or https://.', '这不是有效的链接。模组必须通过 http:// 或 https:// 载入。'],
    ['Please enter the URL of a mod file (JSON or CSS).', '请输入模组文件的链接（JSON 或 CSS）。']
  ]);

  // 一天里的时段名（scripts/time-display.js 的 getDaytime() 全部硬编码）
  // 它们出现在时间提示里，句子已经是中文（"第3天，Dawn"），所以只在含中文的节点上替换词尾
  const DAYPHASE = new Map([
    ['Midnight', '午夜'], ['Predawn', '天将明'], ['Dawn', '黎明'], ['Aurora', '曙光'],
    ['Sunup', '日出'], ['Morning', '上午'], ['Midday', '正午'], ['Afternoon', '下午'],
    ['Sunset', '日落'], ['Eventide', '薄暮'], ['Twilight', '暮色'], ['Gloaming', '昏暮'],
    ['Dusk', '黄昏'], ['Nightfall', '入夜'], ['Night', '夜晚'], ['Invalid time', '时间无效']
  ]);

  // 前缀替换：用于带变量名的句子
  const PREFIX = [
    ['Replaces ', '替换 '],
    ['The mod list is limited to ', '模组列表上限为 '],
    ['The request timed out after ', '请求超时，超过 '],
    ['The server responded with HTTP ', '服务器返回 HTTP '],
    ['The type "', '类型「'],
    ['Example Pack', '示例模组包'],
    ['Your Name', '你的名字'],
    ['What this pack adds.', '这个模组包加了什么。']
  ];

  // 只在这些容器里动手：提示条、mod 面板、消息/提示区
  const SCOPE = '.cursor-enrichment, #tooltip, .visitor-is-here, #mod-feedback, #mod-list, .ui-element-options-mods, .ce-note';

  function fixText(node) {
    const raw = node.nodeValue;
    if (!raw || !/[A-Za-z]{2,}/.test(raw)) return;
    const lead = raw.match(/^\s*/)[0];
    const tail = raw.match(/\s*$/)[0];
    const core = raw.slice(lead.length, raw.length - tail.length);
    if (!core) return;

    const direct = EXACT.get(core);
    if (direct !== undefined) { node.nodeValue = lead + direct + tail; return; }

    const replaced = core.match(/^Replaces (.+)\.$/);
    if (replaced) { node.nodeValue = lead + '替换 ' + replaced[1] + '。' + tail; return; }

    const talkTo = core.match(/^Talk to (.+)$/);
    if (talkTo) { node.nodeValue = lead + '与 ' + talkTo[1] + ' 交谈' + tail; return; }

    // 只在已经含中文的节点上替换时段词，且必须整段以该词结尾
    if (/[\u4e00-\u9fff]/.test(core)) {
      for (const [from, to] of DAYPHASE) {
        if (core.endsWith(from)) { node.nodeValue = lead + core.slice(0, core.length - from.length) + to + tail; return; }
      }
    }

    for (const [from, to] of PREFIX) {
      if (core.startsWith(from)) { node.nodeValue = lead + to + core.slice(from.length) + tail; return; }
    }
  }

  function sweep(root) {
    if (!root) return;
    if (root.nodeType === Node.TEXT_NODE) { fixText(root); return; }
    if (root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_FRAGMENT_NODE) return;
    if (root.nodeType === Node.ELEMENT_NODE && root.matches && root.matches(SCOPE)) {
      // 自身命中：扫一遍子树
    }
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    const batch = [];
    let n;
    while ((n = walker.nextNode())) {
      if (n.parentElement && n.parentElement.closest(SCOPE)) batch.push(n);
    }
    batch.forEach(fixText);
  }

  // 提示条是每次拖拽时重新 innerHTML 写入的，所以用 MutationObserver 同步补翻
  const observer = new MutationObserver(mutations => {
    for (const m of mutations) {
      if (m.type === 'childList') m.addedNodes.forEach(node => sweep(node));
      else if (m.type === 'characterData') fixText(m.target);
    }
  });

  function start() {
    sweep(document.body);
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
