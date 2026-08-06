import ReportView from '../../../components/ReportView';

export default function ReportPage({ params }) {
    return <ReportView workflowId={params.id} />;
}
