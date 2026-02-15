import React from 'react';

const Client = ({ username }) => {
    return (
        <div className="client">
            <div className="avatar" title={username}>
                {username ? username.charAt(0).toUpperCase() : '?'}
            </div>
            <span className="username" style={{ color: '#fff', fontSize: '14px', marginLeft: '5px' }}>{username}</span>
        </div>
    );
};

export default Client;
