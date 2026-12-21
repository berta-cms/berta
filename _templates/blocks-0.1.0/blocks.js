// Frontend behaviour of the blocks template. The page head includes this file for every section of the template;
// the blocks that need a script (the mobile menu toggle, galleries) add their code here.
(function () {
  'use strict';

  // A menu folds behind its button when its links don't fit on one line, or when a row has pushed it under the
  // row's first block; a menu set to fold always or never does so whatever its width. The button opens the links as
  // a panel, and Esc, a click outside, focus leaving the menu or following one of its links closes it again.
  var menus = document.getElementsByClassName('bb-menu');
  var site = null;

  function isUnderRowStart(menu) {
    var row = menu.parentElement;
    var first = row && row.classList.contains('bb-row') ? row.firstElementChild : null;

    return !!first && first !== menu && menu.getBoundingClientRect().top >= first.getBoundingClientRect().bottom;
  }

  // Unfolds the menu with its links on one line, in the same frame, so the site never shows it that way
  function linksFit(menu) {
    var list = menu.querySelector('.bb-menu-list');

    if (!list) {
      return true;
    }

    menu.classList.remove('bb-menu-folded');
    menu.classList.add('bb-menu-measuring');

    var fits = list.scrollWidth <= list.clientWidth && !isUnderRowStart(menu);

    menu.classList.remove('bb-menu-measuring');

    return fits;
  }

  function isOpen(menu) {
    return menu.classList.contains('bb-menu-open');
  }

  function setOpen(menu, open) {
    var button = menu.querySelector('.bb-menu-button');
    var menuSite = menu.closest('.bb-site');

    if (open && menuSite) {
      var offset = menuSite.getBoundingClientRect().left - menu.getBoundingClientRect().left;

      menu.style.setProperty('--bb-menu-panel-left', offset + 'px');
    }

    menu.classList.toggle('bb-menu-open', open);

    if (button) {
      button.setAttribute('aria-expanded', open ? 'true' : 'false');
    }
  }

  function update(menu) {
    var folded =
      menu.classList.contains('bb-menu-fold-always') || (menu.classList.contains('bb-menu-auto') && !linksFit(menu));

    menu.classList.add('bb-menu-ready');
    menu.classList.toggle('bb-menu-folded', folded);
    setOpen(menu, folded && isOpen(menu));
  }

  function updateAll() {
    for (var i = 0; i < menus.length; i++) {
      update(menus[i]);
    }
  }

  // The links fit differently when the site's width changes, as when a scroll bar appears
  function watchSiteWidth() {
    if (site || !window.ResizeObserver) {
      return;
    }

    site = document.querySelector('.bb-site');

    if (!site) {
      return;
    }

    var width = site.getBoundingClientRect().width;

    new ResizeObserver(function () {
      var newWidth = site.getBoundingClientRect().width;

      if (newWidth !== width) {
        width = newWidth;
        updateAll();
      }
    }).observe(site);
  }

  function forEachOpenMenu(callback) {
    for (var i = 0; i < menus.length; i++) {
      if (isOpen(menus[i])) {
        callback(menus[i]);
      }
    }
  }

  document.addEventListener('click', function (event) {
    var target = event.target instanceof Element ? event.target : null;
    var button = target ? target.closest('.bb-menu-button') : null;
    var buttonMenu = button ? button.closest('.bb-menu') : null;

    if (buttonMenu) {
      setOpen(buttonMenu, !isOpen(buttonMenu));
    }

    forEachOpenMenu(function (menu) {
      if (menu !== buttonMenu && (!target || !menu.contains(target) || target.closest('a'))) {
        setOpen(menu, false);
      }
    });
  });

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') {
      forEachOpenMenu(function (menu) {
        setOpen(menu, false);
        menu.querySelector('.bb-menu-button').focus();
      });
    }
  });

  document.addEventListener('focusout', function (event) {
    var menu = event.target instanceof Element ? event.target.closest('.bb-menu') : null;

    if (menu && event.relatedTarget && !menu.contains(event.relatedTarget)) {
      setOpen(menu, false);
    }
  });

  // This file runs in the page head, before the menus exist: they are checked as the page is read, before the
  // browser paints them, and once more when the whole page is there
  if (document.readyState === 'loading') {
    var reading = new MutationObserver(function () {
      watchSiteWidth();
      updateAll();
    });

    reading.observe(document.documentElement, { childList: true, subtree: true });

    document.addEventListener('DOMContentLoaded', function () {
      reading.disconnect();
      watchSiteWidth();
      updateAll();
    });
  } else {
    watchSiteWidth();
    updateAll();
  }

  if (!window.ResizeObserver) {
    window.addEventListener('resize', updateAll);
  }

  if (document.fonts) {
    document.fonts.ready.then(updateAll);
  }
})();
