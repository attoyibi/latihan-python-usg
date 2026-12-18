import test from 'node:test';
import assert from 'node:assert/strict';
import { nilaiAkhir, saranUlang } from '../../site/js/ujian/logic/remidi.js';

test('remidi dibatasi sebesar batas lulus', () => assert.equal(nilaiAkhir({ jenis: 'remidi', utsNilai: 45, ulangNilai: 85, batas: 60 }), 60));
test('remidi lebih rendah: nilai UTS dipakai', () => assert.equal(nilaiAkhir({ jenis: 'remidi', utsNilai: 45, ulangNilai: 30, batas: 60 }), 45));
test('tanpa pembatasan', () => assert.equal(nilaiAkhir({ jenis: 'remidi', utsNilai: 45, ulangNilai: 85, batas: 60, batasi: false }), 85));
test('susulan tidak dibatasi', () => assert.equal(nilaiAkhir({ jenis: 'susulan', utsNilai: null, ulangNilai: 85, batas: 60 }), 85));
test('ditetapkan dosen menang, termasuk nol', () => assert.equal(nilaiAkhir({ jenis: 'remidi', utsNilai: 45, ulangNilai: 85, batas: 60, tetap: 0 }), 0));
test('belum mengerjakan remidi: nilai UTS', () => assert.equal(nilaiAkhir({ jenis: 'remidi', utsNilai: 45, ulangNilai: null, batas: 60 }), 45));
test('saran', () => {
  assert.equal(saranUlang({ ikut: false, batas: 60 }), 'susulan');
  assert.equal(saranUlang({ ikut: true, utsNilai: null, batas: 60 }), 'belum-dinilai');
  assert.equal(saranUlang({ ikut: true, utsNilai: 59, batas: 60 }), 'remidi');
  assert.equal(saranUlang({ ikut: true, utsNilai: 60, batas: 60 }), '');
  assert.equal(saranUlang({ ikut: true, utsNilai: 10, batas: null }), '');
});
