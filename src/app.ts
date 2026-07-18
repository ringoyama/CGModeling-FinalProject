//24FI120
//山本 実乃里
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { MTLLoader } from 'three/examples/jsm/loaders/MTLLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { Group as TweenGroup, Tween, Easing } from "@tweenjs/tween.js";

class ThreeJSContainer {
    private scene!: THREE.Scene;
    private geometry!: THREE.BufferGeometry;
    private material!: THREE.Material;
    private time = 0;
    private light!: THREE.Light;
    private particles!: THREE.Points;
    private particlePos!: THREE.BufferAttribute;

    constructor() {

    }

    // 画面部分の作成(表示する枠ごとに)*
    public createRendererDOM = (width: number, height: number, cameraPos: THREE.Vector3) => {
        const renderer = new THREE.WebGLRenderer();
        renderer.setSize(width, height);
        renderer.setClearColor(new THREE.Color(0x050b2f));
        renderer.shadowMap.enabled = true; //シャドウマップを有効にする

        //カメラの設定
        const camera = new THREE.PerspectiveCamera(75, width / height, 0.1, 1000);
        camera.position.copy(cameraPos);
        camera.lookAt(new THREE.Vector3(0, 0, 0));

        const orbitControls = new OrbitControls(camera, renderer.domElement);

        this.createScene();
        // 毎フレームのupdateを呼んで,render
        // reqestAnimationFrame により次フレームを呼ぶ
        const render: FrameRequestCallback = (_time) => {
            orbitControls.update();

            renderer.render(this.scene, camera);
            requestAnimationFrame(render);
        }
        requestAnimationFrame(render);

        renderer.domElement.style.cssFloat = "left";
        renderer.domElement.style.margin = "10px";
        return renderer.domElement;
    }

    // シーンの作成(全体で1回)
    private createScene = () => {
        this.scene = new THREE.Scene();

        this.geometry = new THREE.PlaneGeometry(30, 30, 150, 150);
        this.geometry.rotateX(-Math.PI / 2);
        this.material = new THREE.MeshPhongMaterial({color:0x0b3d91, side: THREE.DoubleSide, transparent: true, opacity: 0.9, shininess: 20, specular: 0x222222});
        
        const sea = new THREE.Mesh(this.geometry, this.material);
        this.scene.add(sea);

        const pos = this.geometry.attributes.position;

        this.time += 0.03;

        for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i);
            const z = pos.getZ(i);

            const y =
                 Math.sin((x + z) * 0.3 + this.time) * 0.5 +
                 Math.sin(x * 0.8 + this.time * 1.8) * 0.15;

            pos.setY(i, y);
        }
        pos.needsUpdate = true;
        this.geometry.computeVertexNormals();

        //光の追加
        const ambient = new THREE.AmbientLight(0xffffff, 0.4);
        this.scene.add(ambient);

        //海の光（パーティクル作成）
        const particleCount = 10000;

        const particleGeometry = new THREE.BufferGeometry();
        const positions = new Float32Array(particleCount * 3);

        for (let i = 0; i < particleCount; i++) {
            
            //z軸(奥ゆきの配置)
            const z = (Math.random() - 0.5) * 30;

            //zを0~1に変換
            const t = (z + 15) / 30;

            let x = 0;

            //30%の確率で海全体、70%の確率で中央
            if(Math.random() < 0.3) {
                //海全体に薄く
                x = (Math.random() - 0.5) * 30;
            } else {
                //中央に濃く
                const width = 3 + (1 - t) * 18;
                x = (Math.random() - 0.5) * width;
            }
            
            positions[i * 3] = x;
            positions[i * 3 + 1] = 0.1;
            positions[i * 3 + 2] = z;
        }

        particleGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));

        const particleMaterial = new THREE.PointsMaterial({
            color: 0xffffff, size: 0.08, transparent: true, opacity: 0.9, depthWrite: false
        });

        this.particles = new THREE.Points(particleGeometry, particleMaterial);

        this.scene.add(this.particles);

        this.particlePos = particleGeometry.attributes.position as THREE.BufferAttribute;

        //アニメーション管理
        const myTweenGroup = new TweenGroup();

        //イルカ(obj.ファイル)
        let loadOBJ = (objFilePath: string, mtlFilePath: string) => {
            let object = new THREE.Object3D;
            const mtlLoader = new MTLLoader();
            mtlLoader.load(mtlFilePath, (material) =>{
                material.preload();
                const objLoader = new OBJLoader();
                objLoader.setMaterials(material);
                objLoader.load(objFilePath, (obj) =>{
                    //イルカのモデル内のすべてのメッシュに、Three.jsで上書き
                    obj.traverse((child) => {
                        if((child as THREE.Mesh).isMesh) {
                            const meshChild = child as THREE.Mesh;
                            meshChild.material = new THREE.MeshPhongMaterial({color: 0x00aaff, shininess: 30, specular: 0x222222});
                        }
                    });

                    //サイズ調整
                    obj.scale.set(3, 3, 3);

                    //初期位置
                    obj.position.set(0, -2, 0);
                    obj.rotation.set(0, -Math.PI / 4, 0);

                    this.scene.add(obj);

                    //tween.jsによるジャンプアニメーション
                    //上に飛び上がる
                    const jumpUp = new Tween(obj.position, myTweenGroup)
                        .to({  y: 5 }, 1000)
                        .easing(Easing.Quadratic.Out);
                    
                    //飛び上がるときの向き
                    const rotateUp = new Tween(obj.rotation, myTweenGroup)
                        .to({  y: Math.PI / 4}, 1000)
                        .easing(Easing.Quadratic.Out);

                    //海に落ちていく
                    const jumpDown = new Tween(obj.position, myTweenGroup)
                        .to({y: -2 }, 1000)
                        .easing(Easing.Quadratic.In)
                        .onComplete(() => {
                            //着水後、少し待ってから再ジャンプ
                            setTimeout (() => {
                                //再スタート時も同期
                                obj.position.set(0, -2, 0);
                                obj.rotation.set(0, -Math.PI / 4, 0);
                                jumpUp.start(performance.now());
                                rotateUp.start(performance.now());
                            }, 1500);
                    });

                    //落ちるときに頭を下に
                    const rotateDown = new Tween(obj.rotation, myTweenGroup)
                        .to({  y: Math.PI / 4 }, 1000)
                        .easing(Easing.Quadratic.In);

                    //ジャンプが終わったら、また潜っていく
                    jumpUp.chain(jumpDown);
                    rotateUp.chain(rotateDown);

                    //最初のアニメーションを開始
                    jumpUp.start(performance.now());
                    rotateUp.start(performance.now());
                });
            });
            return object;
        }
        const mesh = loadOBJ("./dolphin.obj", "./dolphin.mtl");
        this.scene.add(mesh);

        //らせん状のトーラス型パーティクル
        const splashCount = 6000;
        const splashGeometry = new THREE.BufferGeometry();
        const splashpositions = new Float32Array(splashCount * 3);

        const spiralRadius  = 3.5; //らせん半径
        const heightRange  =7;

        for (let i = 0; i < splashCount; i++) {
            const t = i / splashCount;

            //らせんの回転数
            const theta = t * Math.PI * 6;

            //らせんの軸
            const cx = spiralRadius * Math.sin(theta);
            const cy = (t * heightRange) + 0.8;
            const cz = spiralRadius * Math.cos(theta);

            //らせんの周りにランダムに表示
            const spread = 0.9;
            const x = cx + (Math.random() - 0.5) * spread;
            const y = cy + (Math.random() - 0.5) * spread;
            const z = cz + (Math.random() - 0.5) * spread;

            splashpositions[i * 3] = x;
            splashpositions[i * 3 + 1] = y;
            splashpositions[i * 3 + 2] = z;
        }

        splashGeometry.setAttribute("position", new THREE.BufferAttribute(splashpositions, 3));

        const dolphinParticleMaterial = new THREE.PointsMaterial({color: 0xffffff, size: 0.08, transparent: true, opacity: 0.9, depthWrite: false});

        const dolphinCloud = new THREE.Points(splashGeometry, dolphinParticleMaterial);
        this.scene.add(dolphinCloud);

        //月の作成
        const moonGeometry = new THREE.SphereGeometry(6, 32, 32);
        const moonMaterial = new THREE.MeshBasicMaterial({color: 0xfffaed, transparent: true, opacity: 0.95});
        const moon = new THREE.Mesh(moonGeometry, moonMaterial);

        //海の一番奥に作成
        moon.position.set(0, 5, -14);
        this.scene.add(moon);

        //ライトの設定
        this.light = new THREE.DirectionalLight(0xffffff);
        const lvec = new THREE.Vector3(1, 1, 1).normalize();
        this.light.position.set(lvec.x, lvec.y, lvec.z);
        this.scene.add(this.light);
    
        // 毎フレームのupdateを呼んで，更新
        // reqestAnimationFrame により次フレームを呼ぶ
        const update: FrameRequestCallback = (_time) => {
            this.time += 0.01;

            //作成したグループを現在の時間で更新
            const currentTime = performance.now();
            myTweenGroup.update(currentTime);

            const pos = this.geometry.attributes.position as THREE.BufferAttribute;

            //海の波
            for (let i = 0; i < pos.count; i++) {
                const x = pos.getX(i);
                const z = pos.getZ(i);

                const y = Math.sin(x * 0.4 + this.time) * 0.4 +
                          Math.cos(z * 0.5 + this.time) *0.3;

                pos.setY(i, y);
            }

            pos.needsUpdate = true;

            //パーティクル
            for(let i = 0; i < this.particlePos.count; i++) {
                const x = this.particlePos.getX(i);
                const z = this.particlePos.getZ(i);

                const seaY = Math.sin(x * 0.4 + this.time) * 0.4 +
                          Math.cos(z * 0.5 + this.time) *0.3;

                this.particlePos.setY(i, seaY + 0.1);
            }
            
            this.particlePos.needsUpdate = true;

            this.geometry.computeVertexNormals();

            requestAnimationFrame(update);
        }
        requestAnimationFrame(update);
    }
}

window.addEventListener("DOMContentLoaded", init);

function init() {
    const container = new ThreeJSContainer();

    const viewport = container.createRendererDOM(640, 480, new THREE.Vector3(10, 10, 17));
    document.body.appendChild(viewport);
}
