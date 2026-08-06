import AgentStatusPanel from '../../../components/AgentStatusPanel';

export default function StatusPage({ params }) {
    return <AgentStatusPanel workflowId={params.id} />;
}
