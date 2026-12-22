/**
 * A discipline's skills as a tree (React Flow): one row per level, arrows down from each
 * prerequisite to the skill that needs it, dashed when it's one of several alternatives.
 * Each node shows the picture, name, stat requirement and cost. Selecting a node tells the
 * parent, which shows that skill's card. The whole tree is in view, unless the parent asks
 * it to follow the selected skill.
 */
import { Background, Controls, Handle, MarkerType, Position, ReactFlow, useReactFlow, useViewportStore, type Edge, type FitViewOptions, type Node, type NodeProps } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { useEffect, useMemo } from 'react';
import { costsOf, formatSkillRequirements, inLanguage, statGroups, type Skill } from '@wander/rules';
import { useContent } from '../ContentProvider.tsx';
import { Costs, StatRequirements } from '../icons/GameIcons.tsx';
import { SkillSlot } from '../icons/Slot.tsx';
import { useLanguage } from '../i18n/LanguageProvider.tsx';
import { layoutTree } from './layout.ts';
import styles from './SkillTree.module.css';

type SkillNodeData = { skill: Skill; name: string; note: string; taken: boolean; selected: boolean };
type SkillNode = Node<SkillNodeData, 'skill'>;

function SkillNodeView({ data }: NodeProps<SkillNode>) {
  const stats = statGroups(data.skill);
  const costs = costsOf(data.skill);
  return (
    <div className={styles.node} data-taken={data.taken} data-selected={data.selected}>
      <Handle type="target" position={Position.Top} className={styles.handle} />
      <strong className={styles.name}><SkillSlot skill={data.skill} size="node" />{data.name}</strong>
      {(stats.length > 0 || costs.length > 0) && (
        <span className={styles.meta}>
          {stats.length > 0 && <span><StatRequirements groups={stats} /></span>}
          {costs.length > 0 && <span><Costs costs={costs} /></span>}
        </span>
      )}
      {data.note && <span className={styles.note}>{data.note}</span>}
      <Handle type="source" position={Position.Bottom} className={styles.handle} />
    </div>
  );
}

const nodeTypes = { skill: SkillNodeView };

const WHOLE_TREE: FitViewOptions = { padding: 0.15 };
/** One skill in the middle, a bit under full size: still readable, with its neighbors around it. */
const centeredOn = (id: string): FitViewOptions => ({ nodes: [{ id }], minZoom: 0.85, maxZoom: 0.85 });

/**
 * Centers the skill when another one is selected, when it moves (a new level) and when the
 * box changes size, as when a phone opens the hidden preview. Nothing else centers it, so
 * dragging the tree isn't undone.
 */
function FollowNode({ id, x, y }: { id: string; x: number; y: number }) {
  const { fitView } = useReactFlow();
  const width = useViewportStore((s) => s.width);
  const height = useViewportStore((s) => s.height);
  useEffect(() => {
    if (width && height) void fitView(centeredOn(id));
  }, [fitView, id, x, y, width, height]);
  return null;
}

export interface SkillTreeProps {
  disciplineId: string;
  /** Skills the character has, drawn highlighted. */
  taken?: string[];
  selected?: string;
  onSelect?: (skillId: string) => void;
  /** Keeps the selected skill centered at a readable size, for boxes too small to show the whole tree. */
  follow?: boolean;
}

export function SkillTree({ disciplineId, taken = [], selected, onSelect, follow = false }: SkillTreeProps) {
  const content = useContent();
  const { language, t } = useLanguage();
  const skills = useMemo(() => content.skill.filter((s: Skill) => s.discipline_id === disciplineId), [content, disciplineId]);

  const { nodes, edges } = useMemo(() => {
    const layout = layoutTree(skills);
    const byId = new Map(skills.map((s) => [s.id, s]));
    const nodes: SkillNode[] = layout.nodes.map((n) => {
      const skill = byId.get(n.id)!;
      const unshown = layout.unshown.get(n.id);
      return {
        id: n.id,
        type: 'skill',
        position: { x: n.x, y: n.y },
        data: {
          skill,
          name: inLanguage(content, language, { tab: 'Skills', id: skill.id, field: 'name' }, skill.name, skill.name_en),
          note: unshown ? t('tree.otherDiscipline', { skills: formatSkillRequirements(unshown, content, language) }) : '',
          taken: taken.includes(n.id),
          selected: n.id === selected,
        },
      };
    });
    const edges: Edge[] = layout.edges.map((e) => ({
      id: `${e.from}->${e.to}`,
      source: e.from,
      target: e.to,
      type: 'smoothstep',
      className: e.alternative ? styles.alternative : styles.edge,
      markerEnd: { type: MarkerType.ArrowClosed },
    }));
    return { nodes, edges };
  }, [skills, content, language, t, taken, selected]);

  const followed = follow ? nodes.find((n) => n.id === selected) : undefined;

  if (!skills.length) return <p className={styles.empty}>{t('tree.empty')}</p>;

  return (
    <div className={styles.tree}>
      {/* fitView runs once per mount, so each discipline mounts its own tree. */}
      <ReactFlow
        key={disciplineId}
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodeClick={(_, node) => onSelect?.(node.id)}
        nodesDraggable={false}
        nodesConnectable={false}
        fitView
        fitViewOptions={followed ? centeredOn(followed.id) : WHOLE_TREE}
        minZoom={0.2}
        proOptions={{ hideAttribution: false }}
      >
        <Background gap={24} />
        <Controls showInteractive={false} />
        {followed && <FollowNode id={followed.id} x={followed.position.x} y={followed.position.y} />}
      </ReactFlow>
    </div>
  );
}
