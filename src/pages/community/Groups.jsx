import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardLayout from '../../components/DashboardLayout';
import DashboardCard from '../../components/common/DashboardCard';
import SearchBar from '../../components/common/SearchBar';
import { GroupsPanel } from '../../components/CommunityDirectory';
import { CreateGroupModal } from '../../components/CommunityModals';
import { useAuth } from '../../context/AuthContext';
import { useCommunity } from '../../context/CommunityContext';
import { useToast } from '../../context/ToastContext';

export default function Groups() {
  const { currentUser } = useAuth();
  const { groups, getViewerSocial, toggleJoinGroup, createGroup } = useCommunity();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);

  const viewerRole = currentUser?.type || 'farmer';
  const identity = (currentUser?.email || currentUser?.name || viewerRole)
    .trim()
    .toLowerCase();
  const viewerKey = `${viewerRole}:${identity}`;
  const viewerSocial = getViewerSocial(viewerKey);

  return (
    <DashboardLayout>
      <div className="dashboard-stack">
        <DashboardCard
          title="Agricultural Discussion Groups"
          subtitle="Crop-specific and regional communities shared by farmers, shopkeepers, and experts"
          action={
            <SearchBar
              value={search}
              onChange={setSearch}
              placeholder="Filter groups by crop or region..."
            />
          }
        >
          <GroupsPanel
            groups={groups}
            viewerSocial={viewerSocial}
            searchQuery={search}
            onToggleJoin={(groupId) => toggleJoinGroup(viewerKey, groupId)}
            onOpenGroupFeed={(groupId) => navigate(`/community?group=${encodeURIComponent(groupId)}`)}
            onOpenGroupChat={(groupId) =>
              navigate(`/messages?to=${encodeURIComponent(`group:${groupId}`)}`)
            }
            onOpenCreateGroup={() => setCreateOpen(true)}
          />
        </DashboardCard>
      </div>

      <CreateGroupModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreateGroup={(groupInput) => {
          createGroup(viewerKey, groupInput);
          showToast(`Group "${groupInput.name}" created!`);
        }}
      />
    </DashboardLayout>
  );
}

