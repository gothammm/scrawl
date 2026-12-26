// Calls the drawing tool, which is written in Blood. Numbers are passed as they are. Text and lists go through its
// memory, because WebAssembly takes nothing else.
const encoder = new TextEncoder(), decoder = new TextDecoder();

export async function load() {
  const { instance } = await WebAssembly.instantiateStreaming(fetch("/blooddraw.wasm"));
  const blood = instance.exports;
  blood.__wasm_call_ctors?.();

  // Places in its memory that grow when something longer comes along.
  function room(size) {
    let at = 0, long = 0;
    const grow = (need) => {
      if (need <= long) return at;
      long = Math.max(need, long * 2, size);
      at = blood.blood_alloc(long, 16) >>> 0;
      if (!at) throw new Error("out of memory");
      return at;
    };
    return { grow, get at() { return at; }, get long() { return long; } };
  }

  const size = blood.app_size(), world = blood.blood_alloc(size, 16) >>> 0;
  if (!world) throw new Error("out of memory");
  new Uint8Array(blood.memory.buffer, world, size).fill(0);
  const input = room(65536), more = room(65536), output = room(262144);

  const put = (place, text) => {
    const bytes = encoder.encode(text), at = place.grow(bytes.length || 1);
    new Uint8Array(blood.memory.buffer, at, bytes.length).set(bytes);
    return [at, bytes.length];
  };
  // Asks for something of unknown length, and once more if it did not fit.
  const answer = (call, unit) => {
    output.grow(1);
    let long = call(output.at, Math.floor(output.long / unit));
    if (long * unit > output.long) {
      output.grow(long * unit);
      long = call(output.at, Math.floor(output.long / unit));
    }
    return long;
  };
  const bytes = (call) => { const long = answer(call, 1); return decoder.decode(new Uint8Array(blood.memory.buffer, output.at, long)); };
  const words = (call) => { const long = answer(call, 4); return new Uint32Array(blood.memory.buffer, output.at, long).slice(); };
  const w = [world, 1];

  blood.app_start(...w, (Math.random() * 4294967296) >>> 0);
  return {
    window: (wide, high, ratio) => blood.app_window(...w, wide, high, ratio),
    cover: (left) => blood.app_cover(...w, left),
    down: (id, kind, x, y, press, button, mods) => blood.app_down(...w, id, kind, x, y, press, button, mods),
    drag: (id, x, y, press, mods) => blood.app_drag(...w, id, x, y, press, mods),
    up: (id, x, y) => blood.app_up(...w, id, x, y),
    lost: () => blood.app_lost(...w),
    wheel: (x, y, dx, dy, zoom) => blood.app_wheel(...w, x, y, dx, dy, zoom ? 1 : 0),
    key: (key) => blood.app_key(...w, ...put(input, key)) === 1,
    act: (command) => blood.app_act(...w, ...put(input, command)),
    menu: (x, y) => blood.app_menu(...w, x, y) === 1,
    ask: () => blood.app_ask(...w),
    pass: (now) => blood.app_pass(...w, now),
    scene: (whole) => words((at, long) => blood.app_scene(...w, whole ? 1 : 0, at, long)),
    over: () => words((at, long) => blood.app_over(...w, at, long)),
    shape: (i) => words((at, long) => blood.app_shape(...w, i, at, long)),
    panel: () => JSON.parse(bytes((at, long) => blood.app_panel(...w, at, long))),
    list(text) { const given = put(input, text); return JSON.parse(bytes((at, long) => blood.app_list(...given, at, long))); },
    commands: () => JSON.parse(bytes((at, long) => blood.app_commands(at, long))),
    wanted: () => words((at, long) => blood.app_wanted(...w, at, long)),
    measured(wide) {
      const at = input.grow(wide.length * 4);
      new Float32Array(blood.memory.buffer, at, wide.length).set(wide);
      blood.app_measured(...w, at, wide.length);
    },
    pose: () => JSON.parse(bytes((at, long) => blood.app_pose(...w, at, long))),
    write: (text) => blood.app_write(...w, ...put(input, text)),
    stopWriting: () => blood.app_stop_writing(...w),
    note: () => bytes((at, long) => blood.app_note(...w, at, long)),
    setNote: (text, name) => blood.app_set_note(...w, ...put(input, text), name ? 1 : 0),
    seek: (text, step) => blood.app_seek(...w, ...put(input, text), step),
    freeBlock: () => blood.app_free_block(...w),
    share: (block) => blood.app_share(...w, block),
    unshare: () => blood.app_unshare(...w),
    onlyLook: () => blood.app_only_look(...w),
    idsLeft: () => blood.app_ids_left(...w),
    moreIds: (block) => blood.app_more_ids(...w, block),
    unsent: () => blood.app_unsent(...w) === 1,
    shareOut: () => bytes((at, long) => blood.app_share_out(...w, at, long)),
    shareIn: (text, forget) => blood.app_share_in(...w, ...put(input, text), forget ? 1 : 0),
    me: (key, name) => blood.app_me(...w, ...put(more, key), ...put(input, name)),
    away: () => blood.app_away(...w),
    greet: () => blood.app_greet(...w),
    hereOut: () => bytes((at, long) => blood.app_here_out(...w, at, long)),
    hereIn: (text) => blood.app_here_in(...w, ...put(input, text)),
    people: () => JSON.parse(bytes((at, long) => blood.app_people(...w, at, long))),
    save(only, files) {
      const text = put(more, files);
      return bytes((at, long) => blood.app_save(...w, only ? 1 : 0, ...text, at, long));
    },
    kept: () => blood.app_kept(...w),
    open: (text) => blood.app_open(...w, ...put(input, text)) === 1,
    paste: (text, x, y) => blood.app_paste(...w, ...put(input, text), x, y) === 1,
    pasteText: (text, x, y) => blood.app_paste_text(...w, ...put(input, text), x, y),
    insertImage: (name, wide, high, x, y) => blood.app_insert_image(...w, ...put(input, name), wide, high, x, y),
    imageName: (i) => bytes((at, long) => blood.app_image_name(...w, i, at, long)),
    svg: (chosen, paper, dark) => bytes((at, long) => blood.app_svg(...w, chosen ? 1 : 0, paper ? 1 : 0, dark ? 1 : 0, at, long)),
    picture: (chosen, paper, dark, scale) => words((at, long) => blood.app_picture(...w, chosen ? 1 : 0, paper ? 1 : 0, dark ? 1 : 0, scale, at, long)),
    pictureShape: (i, dark) => words((at, long) => blood.app_picture_shape(...w, i, dark ? 1 : 0, at, long)),
  };
}
