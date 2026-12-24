import type {ContentModule} from './contract';
import type {KnowledgeNode,Relation} from '../lib/model';

const base='https://graspnet.net/';
const rows=[
 ['depth',base+'transcg','透明物体深度补全','杯壁后方的桌面可能被误当成杯壁。','对齐彩色图和深度图，在透明杯的轮廓内对比原始深度与补全结果。若深度落到桌面，夹爪会瞄准错误高度。要单独检查杯口、薄壁和遮挡边缘。','TransCG','透明物体的真实场景 RGB-D 数据集。','项目提供原始 RGB-D、精修深度和透明物体掩码等标注。先选同一视角的一组图，沿杯口画一条剖面，对照原始深度、参考深度与算法输出。','深度误差越低越好抓吗？','整图平均值可能掩盖接触位置的误差。','固定抓取策略和相机，分别输入原始深度与补全深度。比较接触区误差、夹空次数和提起成功率。如果只有背景改善，就不能据此推断抓取改善。'],
 ['pose',base,'多候选抓取','同一只杯子可从杯身两侧或杯柄附近接近。','把每个方案写成夹爪位置、朝向和开口宽度。保留不同方向的候选，先排除会碰邻物的姿态，再比较剩余方案。物体位姿与夹爪位姿需要分开记录。','GraspNet-1Billion','用密集抓取标注研究杂乱桌面。','官方记录了两种 RGB-D 相机采集的 190 个场景，包含 88 个物体。找一件被部分遮挡的物体，对照物体位姿和多个可用抓取姿态，观察相邻物体如何限制接近方向。','候选越多越可靠吗？','增加相似姿态可能只会重复同一种错误。','对同一帧分别取排名前 1、5、20 的候选，统计至少有一个可行姿态的帧比例，以及最终选择成功率。前者上升而后者不变时，应检查排序环节。'],
 ['collision','https://github.com/graspnet/graspnet-baseline','接近路径碰撞筛查','能在杯身闭合，不代表能从外面伸进去。','将夹爪近似为手掌与两根手指，检查候选在点云中的占用冲突。再单独检查接近路径。相机看不到的区域仍有风险，局部筛查无法保证整臂无碰撞。','GraspNet 基线实现','从点云生成候选并查看碰撞筛查。','先阅读仓库的演示入口与碰撞检测代码。保存筛查前后的候选，观察靠近桌面和邻杯的夹爪。记录相机、体素尺寸和阈值，避免把参数变化误认为模型变化。','筛查越严越安全吗？','拒绝所有候选也能得到零碰撞。','在固定的场景集上改变碰撞阈值，同时报告碰撞数、无解场景数和完成数。以全部任务为分母，并单列实际执行次数，检查安全收益是否伴随过多放弃。'],
 ['seal',base+'suction','吸盘密封与抗力矩','吸得住表面，提起来仍可能翻转。','密封取决于吸盘边缘能否贴合局部表面。提起时还要抵抗重力产生的力和力矩。比较盒盖中央与边缘两个平整点，观察吸附点偏离重心投影时的力臂变化。','SuctionNet-1Billion','把吸取质量拆成密封、受力和碰撞条件。','该基准沿用 GraspNet 的数据和划分，提供 seal、wrench 和碰撞标注。先在同一个物体上寻找密封良好但抗重力载荷能力较弱的位置，检查只按平整度排序的盲点。','密封成功为何还会掉落？','把未吸住和搬运途中脱落分开。','保持吸盘、负载和提升轨迹一致，比较中央与偏心吸取。分别记录建立负压、离桌、到达目标三个时刻。偏心组若在离桌后更多失败，再检查力矩和加速度。'],
 ['track',base+'anygrasp.html','跨帧抓取跟踪','目标移动时，保持对同一抓取位置的追踪。','连续两帧的最高分姿态可能分别落在杯柄和杯身。用候选之间的位置和方向对应关系跟踪抓取，目标消失或对应不可信时重新检测，避免追随过期姿态。','AnyGrasp','结合时序对应与物体重心信息的抓取方法。','项目展示了静态清箱与动态抓取。阅读时分别标出重心信息服务于哪个稳定性判断、跨帧对应如何用于跟踪。清箱场景的汇总成功率不能直接代表移动杯子的表现。','轨迹平滑就代表跟得准吗？','平滑也可能引入滞后。','在同一移动序列中比较逐帧选择、平滑与跟踪。按时间戳对齐目标位置，分别统计姿态跳变和执行时刻的位置误差。若跳变减少而误差增大，检查额外延迟。'],
 ['eval','https://graspnetapi.readthedocs.io/en/latest/','离线抓取评测','在固定数据与规则下比较候选质量。','保存每帧候选、分数与坐标系，按同一评测协议运行。分开检查物体熟悉度、遮挡和相机条件。离线评测不包含实际控制器的通信等待和夹爪磨损。','GraspNet API','读取场景、可视化抓取并调用评测接口。','先从文档定位数据加载、抓取表示和评测模块。用同一场景叠加点云与候选，确认单位、轴向和相机编号，再执行批量评测。保留版本及数据划分以便复查。','离线高分能预测现场表现吗？','候选质量和完整任务完成率衡量不同环节。','固定两种方法的测试物体与尝试次数，对照离线排名和现场排名。将失败分为定位、接近、闭合、搬运和放置五类，若排序反转，先追查差异集中在哪一步。'],
] as const;

const nodes:KnowledgeNode[]=[],relations:Relation[]=[];
function graspNodeId(lens:KnowledgeNode['lens'],key:string){
 return 'node-'+(lens==='ecology'?'ecosystem':lens)+'-grasp-'+key;
}
function connect(source:string,target:string,label:string,reason:string){
 relations.push({id:'rel-grasp-'+source+'-'+target,source,target,label,reason});
}
for(const [i,[key,url,method,summary,body,resource,intro,guide,question,hypothesis,plan]] of rows.entries()){
 const d=graspNodeId('domain',key),e=graspNodeId('ecology',key),q=graspNodeId('cognition',key);
 function add(id:string,lens:KnowledgeNode['lens'],kind:string,title:string,summary:string,body:string,heading:string){
  nodes.push({id,lens,title,kind,summary,body,sources:[url],x:240+i*320,y:820,status:'待核实',
   extension:{review:'待作者复核',minutes:2,difficulty:'进阶',sections:[{heading,body}]}});
 }
 add(d,'domain','抓取方法',method,summary,body,'桌面抓放中的作用');
 add(e,'ecology','抓取研究资源',resource,intro,guide,'如何使用这项资源');
 add(q,'cognition','待检验问题',question,hypothesis,plan,'验证方案 · 尚未执行');
 connect(d,e,'查阅研究资源',resource+' 为理解「'+method+'」提供材料。'+intro);
 connect(q,d,'检验方法边界',hypothesis+' '+plan);
 connect(e,q,'设计对照',resource+' 可用于设计对照，不能代替本组的实机验证。'+hypothesis);
}
for(const [from,to,label,reason] of [
 ['vision','depth','补全观测','透明杯可能让深度传感器返回背景距离。'],
 ['task','pose','提出抓法','桌面抓放需要选择夹爪如何接近目标。'],
 ['pose','collision','筛除冲突','相邻物体可能占据手指需要经过的空间。'],
 ['task','seal','更换末端工具','改用吸盘时要检查接触面与载荷。'],
 ['feedback','track','更新候选','新观测需要与上一帧的抓取位置对应。'],
 ['pose','eval','比较候选','用统一协议比较不同候选生成方法。'],
 ['vision-depth-estimation','depth','修正局部误差','透明区域的深度异常需要单独处理。'],
 ['vision-grasp-pose','pose','保留备选','一个物体位姿可以对应多个夹爪姿态。'],
 ['latency','track','约束时效','跟踪结果必须在执行时仍有效。'],
] as const)connect(from==='pose'?graspNodeId('domain',from):from,graspNodeId('domain',to),label,reason);
connect('lerobot',graspNodeId('ecology','pose'),'对照数据用途','区分机器人示范轨迹与单帧抓取姿态标注，两者不能直接互换。');
connect(graspNodeId('ecology','pose'),graspNodeId('ecology','depth'),'扩展材质场景','透明物体需要额外的深度参考。');
for(const key of ['collision','seal','track','eval'])connect(graspNodeId('ecology','pose'),graspNodeId('ecology',key),'项目关联',nodes.find(n=>n.id===graspNodeId('ecology',key))!.summary);
connect('question',graspNodeId('cognition','track'),'追查延迟','运动目标会放大延迟造成的位置偏差。');
connect('question',graspNodeId('cognition','eval'),'区分指标','推理速度和离线分数都不足以单独说明任务可靠性。');
for(const key of ['depth','pose','collision','seal'])connect(graspNodeId('cognition','eval'),graspNodeId('cognition',key),'拆分失败原因',nodes.find(n=>n.id===graspNodeId('cognition',key))!.summary);
export const graspResearch:ContentModule={nodes,relations};
