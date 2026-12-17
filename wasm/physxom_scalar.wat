(module
  (memory (export "memory") 1)
  (func (export "integrate") (param $position i32) (param $velocity i32) (param $count i32) (param $dt f32) (param $gx f32) (param $gy f32) (param $gz f32)
    (local $i i32) (local $p i32) (local $v i32) (local $value f32)
    (block $done
      (loop $loop
        local.get $i
        local.get $count
        i32.ge_u
        br_if $done
        local.get $position
        local.get $i
        i32.const 12
        i32.mul
        i32.add
        local.set $p
        local.get $velocity
        local.get $i
        i32.const 12
        i32.mul
        i32.add
        local.set $v
        local.get $v
        local.get $v
        f32.load
        local.get $gx
        local.get $dt
        f32.mul
        f32.add
        f32.store
        local.get $v
        i32.const 4
        i32.add
        local.get $v
        i32.const 4
        i32.add
        f32.load
        local.get $gy
        local.get $dt
        f32.mul
        f32.add
        f32.store
        local.get $v
        i32.const 8
        i32.add
        local.get $v
        i32.const 8
        i32.add
        f32.load
        local.get $gz
        local.get $dt
        f32.mul
        f32.add
        f32.store
        local.get $p
        local.get $p
        f32.load
        local.get $v
        f32.load
        local.get $dt
        f32.mul
        f32.add
        f32.store
        local.get $p
        i32.const 4
        i32.add
        local.get $p
        i32.const 4
        i32.add
        f32.load
        local.get $v
        i32.const 4
        i32.add
        f32.load
        local.get $dt
        f32.mul
        f32.add
        f32.store
        local.get $p
        i32.const 8
        i32.add
        local.get $p
        i32.const 8
        i32.add
        f32.load
        local.get $v
        i32.const 8
        i32.add
        f32.load
        local.get $dt
        f32.mul
        f32.add
        f32.store
        local.get $i
        i32.const 1
        i32.add
        local.set $i
        br $loop))))
