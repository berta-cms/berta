// Frontend behaviour of the blocks template. The page head includes this file for every section of the template;
// the blocks that need a script (the mobile menu toggle, gallery slideshows, strips, masonry and full screen) add
// their code here.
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

  // A slideshow shows one slide at a time, fading to the next, as tall as the slide it shows, with buttons to the
  // previous and next slide, and moves on by itself after its autoplay seconds. Its video plays, muted, when its
  // slide shows if it is set to autoplay, and pauses when another slide shows. Its image numbers show their slide,
  // the current one marked. Swiper comes with the page's frontend script; without it the slides stay a row to scroll
  // through, and the numbers link to their slides.
  var galleries = document.getElementsByClassName('bb-gallery-slideshow');

  // Whether the page has been read past an element, so all its content is there
  function isRead(element) {
    if (document.readyState !== 'loading') {
      return true;
    }

    for (var node = element; node && node !== document.body; node = node.parentNode) {
      if (node.nextSibling) {
        return true;
      }
    }

    return false;
  }

  function galleryButton(className, label) {
    var button = document.createElement('button');

    button.type = 'button';
    button.className = 'bb-gallery-button ' + className;
    button.setAttribute('aria-label', label);

    return button;
  }

  function showSlideVideos(swiper) {
    var active = swiper.slides[swiper.activeIndex];

    swiper.el.querySelectorAll('video').forEach(function (video) {
      if (active && active.contains(video)) {
        if (video.hasAttribute('data-autoplay')) {
          video.muted = true;
          video.play().catch(function () {});
        }
      } else {
        video.pause();
      }
    });
  }

  function showSlideNumber(swiper) {
    swiper.el.querySelectorAll('.bb-gallery-number').forEach(function (number, index) {
      if (index === swiper.activeIndex) {
        number.setAttribute('aria-current', 'true');
      } else {
        number.removeAttribute('aria-current');
      }
    });
  }

  // The buttons sit at the middle of the slide's image or video, not of the slide with its caption
  function placeSlideButtons(swiper) {
    var slide = swiper.slides[swiper.activeIndex];
    var media = slide && slide.querySelector('.bb-gallery-media');

    if (media) {
      var middle = media.getBoundingClientRect().top - swiper.el.getBoundingClientRect().top + media.offsetHeight / 2;

      swiper.el.style.setProperty('--bb-gallery-media-middle', middle + 'px');
    }
  }

  function showSlide(swiper) {
    showSlideVideos(swiper);
    showSlideNumber(swiper);
    placeSlideButtons(swiper);
  }

  function startSlideshow(gallery) {
    var items = gallery.querySelector('.bb-gallery-items');

    if (gallery.classList.contains('swiper') || !items || items.children.length < 2 || !window.Swiper) {
      return;
    }

    var previous = galleryButton('bb-gallery-previous', 'Previous');
    var next = galleryButton('bb-gallery-next', 'Next');
    var seconds = parseInt(gallery.getAttribute('data-autoplay'), 10);

    gallery.classList.add('swiper');
    items.classList.add('swiper-wrapper');

    for (var i = 0; i < items.children.length; i++) {
      items.children[i].classList.add('swiper-slide');
    }

    gallery.appendChild(previous);
    gallery.appendChild(next);

    var swiper = new window.Swiper(gallery, {
      effect: 'fade',
      fadeEffect: { crossFade: true },
      autoHeight: true,
      rewind: true,
      navigation: { prevEl: previous, nextEl: next, addIcons: false },
      autoplay: seconds > 0 ? { delay: seconds * 1000 } : false,
      on: { init: showSlide, slideChange: showSlide },
    });

    gallery.querySelectorAll('.bb-gallery-number').forEach(function (number, index) {
      number.addEventListener('click', function (event) {
        event.preventDefault();
        swiper.slideTo(index);
      });
    });

    // A slide changes height as its image loads, or as its video's own size replaces its poster's, and the
    // slideshow and its buttons follow
    function followSize() {
      swiper.updateAutoHeight();
      placeSlideButtons(swiper);
    }

    if (window.ResizeObserver) {
      var observer = new ResizeObserver(followSize);

      gallery.querySelectorAll('.bb-gallery-media').forEach(function (media) {
        observer.observe(media);
      });
    } else {
      gallery.querySelectorAll('video').forEach(function (video) {
        video.addEventListener('loadedmetadata', followSize);
      });
    }
  }

  // A strip scrolls sideways by most of its width with its buttons, each shown while there is more to scroll to on
  // its side; without this script it is a row to scroll through
  var strips = document.getElementsByClassName('bb-gallery-strip');
  var STRIP_SCROLL = 0.8;

  function startStrip(gallery) {
    var items = gallery.querySelector('.bb-gallery-items');

    if (gallery.querySelector('.bb-gallery-button') || !items) {
      return;
    }

    var previous = galleryButton('bb-gallery-previous', 'Previous');
    var next = galleryButton('bb-gallery-next', 'Next');

    function showButtons() {
      previous.hidden = items.scrollLeft <= 1;
      next.hidden = items.scrollLeft >= items.scrollWidth - items.clientWidth - 1;
    }

    function scrollBy(step) {
      items.scrollBy({ left: step * items.clientWidth * STRIP_SCROLL, behavior: 'smooth' });
    }

    previous.addEventListener('click', function () {
      scrollBy(-1);
    });
    next.addEventListener('click', function () {
      scrollBy(1);
    });
    items.addEventListener('scroll', showButtons, { passive: true });

    if (window.ResizeObserver) {
      new ResizeObserver(showButtons).observe(items);
    }

    gallery.appendChild(previous);
    gallery.appendChild(next);
    showButtons();
  }

  // Masonry places each file, in the gallery's order, at the top of the column that is shortest so far, the first
  // such column when columns are as tall, so files read across the columns as the gallery orders them. The files keep
  // their order in the page, for the keyboard, screen readers and full screen. Without JavaScript they read down each
  // column. A file's size changing, as with the gallery's width, a caption wrapping or an image loading, places them
  // again.
  var masonries = document.getElementsByClassName('bb-gallery-masonry');

  function placeMasonry(items) {
    var files = items.children;
    var style = getComputedStyle(items);
    var columns = parseInt(style.getPropertyValue('--bb-gallery-columns'), 10) || 3;
    var gap = parseFloat(style.columnGap) || 0;
    var heights = [];
    var sizes = [];

    items.classList.add('bb-gallery-placed');

    for (var c = 0; c < columns; c++) {
      heights.push(0);
    }

    // Every height is read before anything moves, so the page is laid out once
    for (var i = 0; i < files.length; i++) {
      sizes.push(files[i].getBoundingClientRect().height);
    }

    for (var j = 0; j < files.length; j++) {
      var column = 0;

      for (var k = 1; k < columns; k++) {
        if (heights[k] < heights[column] - 0.5) {
          column = k;
        }
      }

      files[j].style.setProperty('--bb-gallery-masonry-column', column);
      files[j].style.setProperty('--bb-gallery-masonry-top', heights[column] + 'px');
      heights[column] += sizes[j] + gap;
    }

    items.style.setProperty('--bb-gallery-masonry-height', Math.max(0, Math.max.apply(null, heights) - gap) + 'px');
  }

  function startMasonry(gallery) {
    var items = gallery.querySelector('.bb-gallery-items');

    if (!items || items.classList.contains('bb-gallery-placed')) {
      return;
    }

    placeMasonry(items);

    if (window.ResizeObserver) {
      var observer = new ResizeObserver(function () {
        placeMasonry(items);
      });

      for (var i = 0; i < items.children.length; i++) {
        observer.observe(items.children[i]);
      }
    } else {
      window.addEventListener('resize', function () {
        placeMasonry(items);
      });
    }
  }

  function startGalleries() {
    for (var i = 0; i < galleries.length; i++) {
      if (isRead(galleries[i])) {
        startSlideshow(galleries[i]);
      }
    }

    for (var j = 0; j < strips.length; j++) {
      if (isRead(strips[j])) {
        startStrip(strips[j]);
      }
    }

    for (var k = 0; k < masonries.length; k++) {
      if (isRead(masonries[k])) {
        startMasonry(masonries[k]);
      }
    }
  }

  // An image of a gallery set to open in full screen opens over the page, with the gallery's other images to browse;
  // without PhotoSwipe, which comes with the page's frontend script, its link opens the image itself
  document.addEventListener('click', function (event) {
    var link = event.target instanceof Element ? event.target.closest('.bb-gallery-fullscreen .bb-gallery-link') : null;
    var element = document.querySelector('.pswp');

    if (!link || !element || !window.PhotoSwipe || !window.PhotoSwipeUI_Default) {
      return;
    }

    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }

    var links = Array.prototype.slice.call(link.closest('.bb-gallery').querySelectorAll('.bb-gallery-link'));
    var images = links.map(function (imageLink) {
      var image = imageLink.querySelector('img');
      var caption = imageLink.parentNode.querySelector('.bb-gallery-caption');

      return {
        src: imageLink.href,
        w: parseInt(image.getAttribute('width'), 10) || image.naturalWidth,
        h: parseInt(image.getAttribute('height'), 10) || image.naturalHeight,
        title: caption ? caption.innerHTML : '',
      };
    });

    if (!images[links.indexOf(link)].w || !images[links.indexOf(link)].h) {
      return;
    }

    event.preventDefault();

    var options = window.bertaGlobalOptions || {};

    new window.PhotoSwipe(element, window.PhotoSwipeUI_Default, images, {
      index: links.indexOf(link),
      history: false,
      shareEl: false,
      loop: true,
      counterEl: options.galleryFullScreenImageNumbers === 'yes',
    }).init();
  });

  // This file runs in the page head, before the menus and galleries exist: they are set up as the page is read,
  // before the browser paints them, and once more when the whole page is there
  if (document.readyState === 'loading') {
    var reading = new MutationObserver(function () {
      watchSiteWidth();
      updateAll();
      startGalleries();
    });

    reading.observe(document.documentElement, { childList: true, subtree: true });

    document.addEventListener('DOMContentLoaded', function () {
      reading.disconnect();
      watchSiteWidth();
      updateAll();
      startGalleries();
    });
  } else {
    watchSiteWidth();
    updateAll();
    startGalleries();
  }

  if (!window.ResizeObserver) {
    window.addEventListener('resize', updateAll);
  }

  if (document.fonts) {
    document.fonts.ready.then(updateAll);
  }
})();
