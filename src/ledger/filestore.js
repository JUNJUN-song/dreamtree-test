// Atomic file save for desktop (U3, Node / desktop shell). Write a temporary file, flush it to disk, then rename it over
// the target: a reader sees either the old complete file or the new complete file, never a partial one. A leftover
// temporary file from an interrupted save is ignored on load.
"use strict";
var fs = require("fs");

function save(file, obj) {
  var tmp = file + ".tmp";
  var fd = fs.openSync(tmp, "w");
  try {
    fs.writeSync(fd, JSON.stringify(obj));
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  fs.renameSync(tmp, file);
}

function load(file) {
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

module.exports = { save: save, load: load };
