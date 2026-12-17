(module
  (memory (import "env" "memory") 1 65535 shared)
  (export "memory" (memory 0))
  (func (export "integrate") (param $position i32) (param $velocity i32) (param $active i32) (param $type i32) (param $start i32) (param $end i32) (param $dt f32) (param $gx f32) (param $gy f32) (param $gz f32)
    (local $i i32) (local $p i32) (local $v i32)
    local.get $start local.set $i
    (block $done
      (loop $loop
        local.get $i local.get $end i32.ge_u br_if $done
        local.get $active local.get $i i32.add i32.load8_u i32.eqz
        if
        else
          local.get $type local.get $i i32.add i32.load8_u i32.const 1 i32.eq
          if
            local.get $position local.get $i i32.const 12 i32.mul i32.add local.set $p
            local.get $velocity local.get $i i32.const 12 i32.mul i32.add local.set $v
            local.get $v local.get $v f32.load local.get $gx local.get $dt f32.mul f32.add f32.store
            local.get $v i32.const 4 i32.add local.get $v i32.const 4 i32.add f32.load local.get $gy local.get $dt f32.mul f32.add f32.store
            local.get $v i32.const 8 i32.add local.get $v i32.const 8 i32.add f32.load local.get $gz local.get $dt f32.mul f32.add f32.store
            local.get $p local.get $p f32.load local.get $v f32.load local.get $dt f32.mul f32.add f32.store
            local.get $p i32.const 4 i32.add local.get $p i32.const 4 i32.add f32.load local.get $v i32.const 4 i32.add f32.load local.get $dt f32.mul f32.add f32.store
            local.get $p i32.const 8 i32.add local.get $p i32.const 8 i32.add f32.load local.get $v i32.const 8 i32.add f32.load local.get $dt f32.mul f32.add f32.store
          end
        end
        local.get $i i32.const 1 i32.add local.set $i
        br $loop))))
