# TriMap 月球纹理

原始数据来自 [NASA's Scientific Visualization Studio · CGI Moon Kit](https://svs.gsfc.nasa.gov/4720/)，可视化由 Ernie Wright 制作。使用 Lunar Reconnaissance Orbiter 的 LROC 相机彩色图 `lroc_color_16bit_srgb_4k.tif` 和 LOLA 激光测高图 `ldem_16_uint.tif`。两张图的中央经线均为 0°。

## 处理方式

1. 分别将两幅原图按等距圆柱投影缩放到 2048 × 1024 和 1280 × 640。将彩色图转换为灰度，写入绿色通道。
2. 以相邻高程像素的中心差分计算向东、向南的局部坡度。沿经度方向循环取样，按纬度修正采样间距，并限制极区放大。两个坡度分量按 `round(128 + 420 × slope)` 编码至红色、蓝色通道，范围限制在 0 至 255。
3. 以 WebP 有损质量 79、smartSubsample 和 effort 5 编码为 `lunar-fields.webp` 和 `lunar-fields-small.webp`。这些文件存放材质参数，直接打开时颜色会与页面上的月球不同。

浏览器按当前旋转角度对球面采样，并用坡度计算受光变化。光照方向、月缘色彩、星云凝聚过程和自转速度服务于页面视觉设计，不能据此测量地形或推算真实月相。
