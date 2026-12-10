(function () {
  'use strict';

  // One queue for draft writes and submissions. An edit during a request remains queued.
  window.createMpWorkSync = function (options) {
    var edit = 0, saved = 0, requested = 0, submitted = 0;
    var timer, busy = false, manual = false, retries = 0;
    var delay = options.delay || 3000;

    function pending() { return saved < edit || submitted < requested; }

    function schedule(ms) {
      clearTimeout(timer);
      timer = setTimeout(function () { run(false); }, ms);
    }

    async function run(keepalive) {
      if (busy || !pending()) return;
      if (!options.ready()) {
        if (!keepalive) schedule(250);
        return;
      }
      clearTimeout(timer);
      var currentEdit = edit, currentRequest = requested;
      var shouldSubmit = submitted < currentRequest;
      var manualRequest = manual;
      var failed = false;
      var stage = 'save';
      busy = true;
      options.state('busy', true);
      try {
        var snapshot = options.capture();
        if (saved < currentEdit) {
          options.state('saving');
          await options.save(snapshot, keepalive);
          saved = currentEdit;
          options.state('saved', saved < edit);
        }
        if (shouldSubmit && currentRequest === requested) {
          stage = 'submit';
          options.state('submitting');
          var result = await options.submit(snapshot, keepalive);
          submitted = currentRequest;
          if (submitted === requested) manual = false;
          options.state('submitted', { result: result, manual: manualRequest, pending: submitted < requested });
        }
        retries = 0;
      } catch (err) {
        failed = true;
        options.state('error', { stage: stage, error: err, manual: manualRequest });
        if (err.retryable && !keepalive && retries < 3) {
          retries += 1;
          schedule(retries * 5000);
        }
      } finally {
        busy = false;
        options.state('busy', false);
        if (pending() && (!failed || edit > currentEdit || requested > currentRequest) && !keepalive) schedule(delay);
      }
    }

    return {
      change: function (submit) {
        edit += 1;
        if (submit) requested += 1;
        retries = 0;
        options.state('pending', { submit: submitted < requested });
        schedule(delay);
      },
      submit: function () {
        requested += 1;
        manual = true;
        retries = 0;
        return run(false);
      },
      resume: function () { if (pending()) schedule(0); },
      flush: function () { if (pending()) return run(true); }
    };
  };
})();
