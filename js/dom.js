/* dom.js — small DOM helpers shared by components. */
(function () {
  'use strict';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function el(tag, className, attrs, children) {
    const node = document.createElement(tag);
    if (className) {
      if (Array.isArray(className)) node.classList.add.apply(node.classList, className);
      else node.className = className;
    }
    if (attrs) {
      for (const key in attrs) {
        const val = attrs[key];
        if (val == null) continue;
        if (key === 'style' && typeof val === 'object') {
          for (const prop in val) node.style[prop] = val[prop];
        } else if (key.startsWith('on') && typeof val === 'function') {
          node.addEventListener(key.slice(2), val);
        } else if (key === 'dataset') {
          for (const prop in val) node.dataset[prop] = val[prop];
        } else if (val === true) {
          node.setAttribute(key, '');
        } else if (val !== false) {
          node.setAttribute(key, val);
        }
      }
    }
    appendChildren(node, children);
    return node;
  }

  function appendChildren(node, children) {
    if (children == null) return;
    const list = Array.isArray(children) ? children : [children];
    for (const child of list) {
      if (child == null || child === false) continue;
      node.appendChild(typeof child === 'object' ? child : document.createTextNode(String(child)));
    }
  }

  function clear(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
    return node;
  }

  window.Steady = window.Steady || {};
  window.Steady.dom = { el, esc, clear };
})();
