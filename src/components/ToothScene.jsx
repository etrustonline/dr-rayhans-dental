import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

// A glossy, procedurally modelled 3D tooth with floating sparkles and bubbles.
function buildTooth() {
  const group = new THREE.Group()
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, roughness: 0.16, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.06,
    sheen: 0.6, sheenColor: new THREE.Color(0xbfe3ff), sheenRoughness: 0.4,
  })

  // Crown: a sphere sculpted with four cusps, a central groove and a narrowing neck.
  const crownGeo = new THREE.SphereGeometry(1, 160, 120)
  const p = crownGeo.attributes.position
  const v = new THREE.Vector3()
  const bump = (x, z, cx, cz, s) => Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / s)
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    let { x, y, z } = v
    if (y < 0) { const k = 1 - 0.32 * -y; x *= k; z *= k }
    y *= 0.82
    if (y > 0) {
      const w = Math.min(1, y / 0.55)
      const cusps = bump(x, z, 0.42, 0.34, 0.07) + bump(x, z, -0.42, 0.34, 0.07) + bump(x, z, 0.42, -0.34, 0.07) + bump(x, z, -0.42, -0.34, 0.07)
      y += 0.16 * cusps * w
      y -= 0.14 * bump(x, z, 0, 0, 0.06) * w
    }
    p.setXYZ(i, x * 1.12, y, z)
  }
  crownGeo.computeVertexNormals()
  const crown = new THREE.Mesh(crownGeo, mat)
  group.add(crown)

  // Two tapered roots.
  const pts = []
  for (let i = 0; i <= 24; i++) {
    const t = i / 24
    const r = 0.36 * Math.pow(1 - t, 0.75) + 0.03
    pts.push(new THREE.Vector2(r, -t * 1.45))
  }
  pts.push(new THREE.Vector2(0, -1.47))
  const rootGeo = new THREE.LatheGeometry(pts, 64)
  ;[-1, 1].forEach((side) => {
    const root = new THREE.Mesh(rootGeo, mat)
    root.position.set(side * 0.42, -0.32, 0)
    root.rotation.z = side * 0.16
    group.add(root)
  })
  group.position.y = 0.35
  return { group, mat }
}

function sparkleShape(r = 0.18) {
  const s = new THREE.Shape()
  const k = r * 0.22
  s.moveTo(0, r)
  s.quadraticCurveTo(k, k, r, 0)
  s.quadraticCurveTo(k, -k, 0, -r)
  s.quadraticCurveTo(-k, -k, -r, 0)
  s.quadraticCurveTo(-k, k, 0, r)
  return s
}

export default function ToothScene({ className = '' }) {
  const wrap = useRef(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const el = wrap.current
    let renderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
    } catch {
      setFailed(true)
      return
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.05
    el.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const pmrem = new THREE.PMREMGenerator(renderer)
    const env = new RoomEnvironment()
    scene.environment = pmrem.fromScene(env, 0.04).texture
    env.dispose()

    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100)
    camera.position.set(0, 0.2, 8.4)

    scene.add(new THREE.HemisphereLight(0xe3f2ff, 0xffd6ea, 0.9))
    const key = new THREE.DirectionalLight(0xffffff, 2.2)
    key.position.set(3, 4, 5)
    scene.add(key)
    const rim = new THREE.DirectionalLight(0xff6fb5, 1.6)
    rim.position.set(-4, -1, -3)
    scene.add(rim)
    const rim2 = new THREE.DirectionalLight(0x4fb0ff, 1.8)
    rim2.position.set(4, -2, -4)
    scene.add(rim2)

    const { group: tooth, mat: toothMat } = buildTooth()
    const pivot = new THREE.Group()
    pivot.add(tooth)
    scene.add(pivot)

    // Orbit ring
    const ringMat = new THREE.MeshPhysicalMaterial({ color: 0xff4fa3, roughness: 0.25, clearcoat: 1, emissive: 0x7a0040, emissiveIntensity: 0.15 })
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.035, 24, 200), ringMat)
    ring.rotation.set(Math.PI / 2.4, 0.2, 0)
    scene.add(ring)
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.02, 16, 200), new THREE.MeshPhysicalMaterial({ color: 0x3fa9f5, roughness: 0.2, clearcoat: 1 }))
    ring2.rotation.set(Math.PI / 1.8, -0.4, 0.3)
    scene.add(ring2)

    // Floating sparkles and bubbles
    const floaters = []
    const starGeo = new THREE.ExtrudeGeometry(sparkleShape(0.22), { depth: 0.05, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 3 })
    const starMats = [
      new THREE.MeshPhysicalMaterial({ color: 0x2b8ee8, roughness: 0.2, clearcoat: 1, emissive: 0x0b3d77, emissiveIntensity: 0.3 }),
      new THREE.MeshPhysicalMaterial({ color: 0xff4fa3, roughness: 0.2, clearcoat: 1, emissive: 0x6b0035, emissiveIntensity: 0.3 }),
    ]
    const bubbleGeo = new THREE.SphereGeometry(1, 48, 32)
    const bubbleMats = [
      new THREE.MeshPhysicalMaterial({ color: 0x9fd4ff, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.75 }),
      new THREE.MeshPhysicalMaterial({ color: 0xffb3d6, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.75 }),
      new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.85 }),
    ]
    const spots = [
      [-2.3, 1.5, 0.4], [2.2, 1.7, -0.5], [2.6, -0.6, 0.6], [-2.6, -1.0, -0.3], [-1.3, -2.0, 0.8],
      [1.6, -1.9, -0.2], [0.2, 2.35, -1], [-2.9, 0.3, -1.2], [3.0, 0.6, -1.4],
    ]
    spots.forEach((s, i) => {
      const isStar = i % 3 !== 2
      const m = isStar
        ? new THREE.Mesh(starGeo, starMats[i % 2])
        : new THREE.Mesh(bubbleGeo, bubbleMats[i % 3])
      if (!isStar) m.scale.setScalar(0.12 + (i % 4) * 0.05)
      else m.scale.setScalar(0.8 + (i % 3) * 0.35)
      m.position.set(...s)
      m.userData = { base: new THREE.Vector3(...s), speed: 0.6 + (i % 5) * 0.18, phase: i * 1.3 }
      scene.add(m)
      floaters.push(m)
    })

    const resize = () => {
      const w = el.clientWidth || 1
      const h = el.clientHeight || 1
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      // keep the tooth framed on narrow screens
      camera.position.z = w / h < 0.9 ? 10.2 : 8.4
      camera.updateProjectionMatrix()
    }
    const ro = new ResizeObserver(resize)
    ro.observe(el)
    resize()

    const target = { x: 0, y: 0 }
    const onMove = (e) => {
      const r = el.getBoundingClientRect()
      target.x = ((e.clientX - r.left) / r.width - 0.5) * 0.9
      target.y = ((e.clientY - r.top) / r.height - 0.5) * 0.6
    }
    window.addEventListener('pointermove', onMove, { passive: true })

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let visible = true
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting }, { threshold: 0 })
    io.observe(el)

    const t0 = performance.now()
    let raf
    const tick = () => {
      raf = requestAnimationFrame(tick)
      if (!visible) return
      const t = reduce ? 1.2 : (performance.now() - t0) / 1000
      pivot.rotation.y += ((t * 0.45 + target.x) - pivot.rotation.y) * 0.05
      pivot.rotation.x += ((-0.12 + target.y) - pivot.rotation.x) * 0.05
      pivot.position.y = Math.sin(t * 1.2) * 0.12
      ring.rotation.z = t * 0.35
      ring2.rotation.z = -t * 0.22
      floaters.forEach((m) => {
        const { base, speed, phase } = m.userData
        m.position.y = base.y + Math.sin(t * speed + phase) * 0.18
        m.position.x = base.x + Math.cos(t * speed * 0.7 + phase) * 0.08
        m.rotation.z = t * speed * 0.6
        m.rotation.y = Math.sin(t * speed) * 0.6
      })
      renderer.render(scene, camera)
    }
    tick()

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect(); io.disconnect()
      window.removeEventListener('pointermove', onMove)
      scene.traverse((o) => { if (o.geometry) o.geometry.dispose() })
      ;[toothMat, ringMat, ...starMats, ...bubbleMats].forEach((m) => m.dispose())
      pmrem.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [])

  return (
    <div ref={wrap} className={`tooth-scene ${className}`}>
      {failed && <img src={`${import.meta.env.BASE_URL}logo-mark.svg`} alt="" className="tooth-fallback" />}
    </div>
  )
}
